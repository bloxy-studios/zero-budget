"""Writes evals/<suite>/<case>/ folders in the `claude plugin eval` layout."""
import importlib.util, json, pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]

def load(path):
    spec = importlib.util.spec_from_file_location("cases", path)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod

def write_suite(suite, cases, default_tools, runs):
    base = ROOT / "evals" / suite
    if base.exists(): shutil.rmtree(base)
    for c in cases:
        d = base / c["name"]; (d / "graders").mkdir(parents=True)
        tools = c.get("tools", default_tools)
        fm = ["---", f"tags: [{', '.join([suite] + c.get('tags', []))}]", "max_turns: 40", "timeout_seconds: 900",
              f"runs: {c.get('runs', runs)}", f"allowed_tools: [{', '.join(tools)}]"]
        if c.get("disallowed"): fm.append(f"disallowed_tools: [{', '.join(c['disallowed'])}]")
        fm.append("---")
        (d / "prompt.md").write_text("\n".join(fm) + "\n\n" + c["prompt"].strip() + "\n")
        (d / "case.yaml").write_text(f'schema_version: "1.1"\nname: {c["name"]}\nexpected_outcome: |\n  {c["outcome"]}\n')
        n = 0
        for dim, text in c["graders"]:
            n += 1
            slug = re.sub(r"[^a-z0-9]+", "-", dim.lower()).strip("-")
            (d / "graders" / f"{n:02d}-{slug}.md").write_text(f"---\ntype: llm\nfocus: last_message\nweight: 1\n---\n\n{text}\n")
        n += 1
        if c.get("negative"):
            (d / "graders" / f"{n:02d}-skill-not-invoked.md").write_text("---\ntype: tool_used\ntool: Skill\ninput_match: 'zero-budget'\nmin: 0\nmax: 0\n---\n")
        else:
            (d / "graders" / f"{n:02d}-skill-invoked.md").write_text("---\ntype: tool_used\ntool: Skill\ninput_match: 'zero-budget'\nmin: 1\n---\n")
    print(f"wrote {len(cases)} cases to evals/{suite}")


def write_triggers():
    """Activation cases from evals/triggers/trigger-eval.json: prompt + one tool_used grader each."""
    items = json.loads((ROOT / "evals/triggers/trigger-eval.json").read_text())
    base = ROOT / "evals/triggers/cases"
    if base.exists(): shutil.rmtree(base)
    for i, it in enumerate(items, 1):
        kind = "pos" if it["should_trigger"] else "neg"
        name = f"trigger-{kind}-{i:02d}"
        d = base / name; (d / "graders").mkdir(parents=True)
        (d / "prompt.md").write_text("---\ntags: [trigger, trigger-%s]\nmax_turns: 4\ntimeout_seconds: 240\nruns: 3\nallowed_tools: [Read, Glob, Grep, Skill]\n---\n\n%s\n" % (kind, it["query"]))
        (d / "case.yaml").write_text(f'schema_version: "1.1"\nname: {name}\nexpected_outcome: |\n  The zero-budget skill is {"invoked" if it["should_trigger"] else "NOT invoked"}.\n')
        rng = "min: 1" if it["should_trigger"] else "min: 0\nmax: 0"
        (d / "graders/01-activation.md").write_text(f"---\ntype: tool_used\ntool: Skill\ninput_match: 'zero-budget'\n{rng}\n---\n")
    print(f"wrote {len(items)} trigger cases")

if __name__ == "__main__":
    mod = load(pathlib.Path(__file__).with_name("cases.py"))
    targets = sys.argv[1:] or ["dev", "triggers"]
    if "dev" in targets: write_suite("dev", mod.CASES, mod.WEB, runs=1)
    if "triggers" in targets: write_triggers()
    if "holdout" in targets:
        hold = load(pathlib.Path(__file__).with_name("holdout.py"))
        write_suite("holdout", hold.CASES, mod.WEB, runs=2)
