"""Summarize a `claude plugin eval --json` result: per-case with/without scores, failed graders."""
import json, sys
d = json.load(open(sys.argv[1]))
print(f"cost ${d['costUsd']:.2f}  duration {d['durationSeconds']}s  judge={d['suite']['judgeModel']}  agg={d['aggregates']}")
tw = tb = 0; n = 0; fired = 0; fired_n = 0
for c in d['cases']:
    a = c['aggregates']
    def grads(arm):
        out = []
        for r in c['arms'].get(arm, []):
            for g in r.get('graders', []):
                out.append((g.get('name') or g.get('file'), g.get('passed'), g.get('scored', True)))
        return out
    w = grads('with'); b = grads('without')
    ind = [p for (nm, p, s) in w if 'skill' in str(nm)]
    if ind:
        fired_n += 1; fired += 1 if all(ind) else 0
    fails_w = [nm for (nm, p, s) in w if p is False and 'skill' not in str(nm)]
    fails_b = [nm for (nm, p, s) in b if p is False]
    print(f"{c['name'][:34]:34} with={a.get('score')} without={a.get('scoreWithout')} Δ={a.get('delta')}  skill-indicator={ind}  failsW={fails_w} failsB={fails_b}")
    if a.get('score') is not None: tw += a['score']; n += 1
    if a.get('scoreWithout') is not None: tb += a['scoreWithout']
    errs = [r.get('error') for arm in c['arms'].values() for r in arm if r.get('error')]
    if errs: print('   ERRORS:', errs)
print(f"\nmean with={tw/n:.3f} without={tb/n:.3f}  skill-indicator pass {fired}/{fired_n}")
