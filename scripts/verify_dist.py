#!/usr/bin/env python3
"""Verify distribution archives: required files, exactly one SKILL.md, valid JSON manifests,
no unsafe paths, and byte-for-byte reproducibility (rebuild into a temp dir and compare hashes)."""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"

REQUIRED = {
    "skill.zip": ["zero-budget/SKILL.md", "zero-budget/agents/openai.yaml", "zero-budget/scripts/zerobudget.mjs", "zero-budget/references/catalog-snapshot.md"],
    "zero-budget-claude-code-plugin": [".claude-plugin/plugin.json", "zero-budget/SKILL.md", "README.md", "LICENSE"],
    "zero-budget-mcp-claude-code-plugin": [".claude-plugin/plugin.json", ".mcp.json", "server/zero-budget-mcp.mjs"],
    "zero-budget-openai-plugin-local-mcp": ["plugin.json", "mcp.json", "server/zero-budget-mcp.mjs", "skills/zero-budget/SKILL.md", "assets/icon.png"],
    "zero-budget-openai-plugin-v": ["plugin.json", "skills/zero-budget/SKILL.md", "assets/icon.png"],
    "zero-budget-cursor-plugin-local-mcp": [".cursor-plugin/plugin.json", "mcp.json", "skills/zero-budget/SKILL.md"],
    "zero-budget-cursor-plugin-v": [".cursor-plugin/plugin.json", "skills/zero-budget/SKILL.md", "assets/icon.png"],
}


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def main() -> int:
    errors: list[str] = []
    zips = sorted(DIST.glob("*.zip"))
    if not zips:
        print("no archives in dist/ — run `pnpm dist`", file=sys.stderr)
        return 1
    for z in zips:
        with zipfile.ZipFile(z) as zf:
            names = zf.namelist()
            for n in names:
                if n.startswith("/") or ".." in n.split("/"):
                    errors.append(f"{z.name}: unsafe path {n}")
                info = zf.getinfo(n)
                if (info.external_attr >> 16) & 0o170000 == 0o120000:
                    errors.append(f"{z.name}: symlink {n}")
            skills = [n for n in names if n.endswith("/SKILL.md") or n == "SKILL.md"]
            expected = 0 if z.name.startswith("zero-budget-mcp-claude-code-plugin") else 1
            if len(skills) != expected:
                errors.append(f"{z.name}: expected {expected} SKILL.md, found {len(skills)}")
            for key, req in REQUIRED.items():
                if z.name.startswith(key) or z.name == key:
                    for r in req:
                        if r not in names:
                            errors.append(f"{z.name}: missing {r}")
            for n in names:
                if n.endswith(".json"):
                    try:
                        json.loads(zf.read(n))
                    except ValueError as e:
                        errors.append(f"{z.name}: {n} is not valid JSON ({e})")
    with tempfile.TemporaryDirectory() as tmp:
        rel = Path(tmp).relative_to(Path(tmp).anchor)
        subprocess.run([sys.executable, str(ROOT / "scripts/build_dist.py"), "--out", str(Path("/") / rel)], check=True, capture_output=True)
        for z in zips:
            other = Path(tmp) / z.name
            if not other.exists() or sha(other) != sha(z):
                errors.append(f"{z.name}: not reproducible (rebuild differs)")
    if errors:
        print("Distribution verification failed:\n- " + "\n- ".join(errors), file=sys.stderr)
        return 1
    print(f"dist OK: {len(zips)} archives verified, reproducible.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
