#!/usr/bin/env python3
"""Build reproducible distribution archives from the canonical sources.

Every archive is assembled from `zero-budget/` (the one canonical skill), platform manifests in
`plugins/` and `.claude-plugin/`, and the generated MCP bundle. No symlinks, no paths outside the
package, fixed timestamps and sorted entries so identical inputs give byte-identical zips.

Usage: python3 scripts/build_dist.py [--out dist]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import stat
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "zero-budget"
FIXED_TIME = (2026, 1, 1, 0, 0, 0)
EXCLUDE_NAMES = {".DS_Store", "__pycache__", "node_modules"}


def version() -> str:
    return json.loads((ROOT / ".claude-plugin/plugin.json").read_text())["version"]


def files_under(base: Path) -> list[Path]:
    out = []
    for p in sorted(base.rglob("*")):
        if any(part in EXCLUDE_NAMES for part in p.parts):
            continue
        if p.is_symlink():
            raise SystemExit(f"refusing to package symlink: {p}")
        if p.is_file():
            out.append(p)
    return out


def write_zip(dest: Path, entries: list[tuple[str, bytes, bool]]) -> None:
    """entries: (archive path, content, executable)."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(dest, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for name, data, executable in sorted(entries, key=lambda e: e[0]):
            if name.startswith("/") or ".." in Path(name).parts:
                raise SystemExit(f"unsafe archive path: {name}")
            info = zipfile.ZipInfo(name, date_time=FIXED_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            mode = 0o755 if executable else 0o644
            info.external_attr = (stat.S_IFREG | mode) << 16
            info.create_system = 3
            zf.writestr(info, data)


def skill_entries(prefix: str) -> list[tuple[str, bytes, bool]]:
    entries = []
    for f in files_under(SKILL):
        rel = f.relative_to(SKILL).as_posix()
        entries.append((f"{prefix}{rel}", f.read_bytes(), rel.endswith(".mjs")))
    return entries


def common_docs(prefix: str = "") -> list[tuple[str, bytes, bool]]:
    return [(f"{prefix}{n}", (ROOT / n).read_bytes(), False) for n in ("README.md", "LICENSE") if (ROOT / n).exists()]


def mcp_bundle() -> bytes:
    p = ROOT / "plugins/claude-code/zero-budget-mcp/server/zero-budget-mcp.mjs"
    if not p.exists():
        raise SystemExit("MCP bundle missing — run `pnpm build` first")
    return p.read_bytes()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="dist")
    out = ROOT / ap.parse_args().out
    if out.exists():
        shutil.rmtree(out)
    v = version()
    icon = (ROOT / "assets/icon-512.png").read_bytes()
    built: dict[str, Path] = {}

    # 1. Standalone skill (Agent Skills standard): one top-level folder.
    built["skill.zip"] = out / "skill.zip"
    write_zip(built["skill.zip"], skill_entries("zero-budget/"))
    shutil.copyfile(built["skill.zip"], out / f"zero-budget-skill-v{v}.zip")

    # 2. Claude Code plugin (skill only) — same layout as the repo root plugin.
    cc = [(".claude-plugin/plugin.json", (ROOT / ".claude-plugin/plugin.json").read_bytes(), False),
          (".claude-plugin/icon.png", icon, False)] + skill_entries("zero-budget/") + common_docs()
    built["claude-code"] = out / f"zero-budget-claude-code-plugin-v{v}.zip"
    write_zip(built["claude-code"], cc)

    # 3. Claude Code MCP plugin.
    mcp_dir = ROOT / "plugins/claude-code/zero-budget-mcp"
    ccm = [(f.relative_to(mcp_dir).as_posix(), f.read_bytes(), f.suffix == ".mjs") for f in files_under(mcp_dir)]
    built["claude-code-mcp"] = out / f"zero-budget-mcp-claude-code-plugin-v{v}.zip"
    write_zip(built["claude-code-mcp"], ccm + [("LICENSE", (ROOT / "LICENSE").read_bytes(), False)])

    # 4. OpenAI / Codex plugin, skills-only (submittable layout: plugin.json + skills/ + assets/).
    oa_manifest = (ROOT / "plugins/openai/plugin.json").read_bytes()
    oa = [("plugin.json", oa_manifest, False), ("assets/icon.png", icon, False)] + skill_entries("skills/zero-budget/") + common_docs()
    built["openai"] = out / f"zero-budget-openai-plugin-v{v}.zip"
    write_zip(built["openai"], oa)

    # 5. OpenAI / Codex plugin with a LOCAL stdio MCP server (desktop/local install only — not
    #    eligible for the public directory, which requires a public HTTPS MCP endpoint).
    manifest = json.loads(oa_manifest)
    manifest["extensions"]["com.openai"]["requires_local_executor"] = True
    oam = [("plugin.json", (json.dumps(manifest, indent=2) + "\n").encode(), False),
           ("mcp.json", (ROOT / "plugins/openai/mcp.local.json").read_bytes(), False),
           ("server/zero-budget-mcp.mjs", mcp_bundle(), True),
           ("assets/icon.png", icon, False)] + skill_entries("skills/zero-budget/") + common_docs()
    built["openai-mcp"] = out / f"zero-budget-openai-plugin-local-mcp-v{v}.zip"
    write_zip(built["openai-mcp"], oam)

    # 6. Cursor-compatible plugin (.cursor-plugin/plugin.json + skills/), skills-only and local-MCP variants.
    cu = [(".cursor-plugin/plugin.json", (ROOT / "plugins/cursor/plugin.json").read_bytes(), False),
          ("assets/icon.png", icon, False)] + skill_entries("skills/zero-budget/") + common_docs()
    built["cursor"] = out / f"zero-budget-cursor-plugin-v{v}.zip"
    write_zip(built["cursor"], cu)
    built["cursor-mcp"] = out / f"zero-budget-cursor-plugin-local-mcp-v{v}.zip"
    write_zip(built["cursor-mcp"], cu + [("mcp.json", (ROOT / "plugins/cursor/mcp.local.json").read_bytes(), False),
                                         ("server/zero-budget-mcp.mjs", mcp_bundle(), True)])

    sums = []
    for p in sorted(out.glob("*.zip")):
        sums.append(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}")
    (out / "SHA256SUMS").write_text("\n".join(sums) + "\n")
    for line in sums:
        name = line.split("  ")[1]
        print(f"{(out / name).stat().st_size / 1024:8.0f} KB  {name}")


if __name__ == "__main__":
    main()
