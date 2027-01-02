"""Rescore the recorded model outputs from their raw text and tokens.

Loads no model. Reads the frozen puzzles and the three recorded runs, applies scoring.py
again, and fails if any recorded verdict or total disagrees.
"""
import hashlib, json
from pathlib import Path
from scoring import score_text, score_typed

HERE = Path(__file__).resolve().parent
read = lambda name: json.loads((HERE / name).read_text())
cases, freeze = read('benchmark100.json'), read('freeze-receipt.json')
if hashlib.sha256((HERE / 'benchmark100.json').read_bytes()).hexdigest() != freeze['benchmark_sha256']:
    raise SystemExit('The puzzle file is not the frozen one.')

def typed_answer(ids):
    if ids == [17] * 16: return 'UNSAT'
    if all(33 <= t <= 36 for t in ids): return ''.join(str(t - 32) for t in ids)
    return 'INVALID_OUTPUT'

for name, label in (('baseline100.json', 'original model, natural-language prompt'),
                    ('base-typed100.json', 'original model, typed protocol'),
                    ('edited100.json', 'compiled model, typed protocol')):
    run = read(name); total = sat = 0
    if len(run['rows']) != 100: raise SystemExit(name + ': expected 100 rows')
    for case, row in zip(cases, run['rows']):
        if (case['id'], case['puzzle']) != (row['id'], row['puzzle']): raise SystemExit(name + ': puzzles differ')
        ok = score_text(row['raw_completion'], case)['pass_'] if 'raw_completion' in row else \
            not row['nonfinite'] and score_typed(typed_answer(row['raw_ids']), case)
        if bool(ok) != row['pass_']: raise SystemExit(f"{name}: case {row['id']} rescored differently")
        total += bool(ok); sat += bool(ok) and case['solution_count'] > 0
    if total != run['pass_']: raise SystemExit(name + ': total differs')
    print(f'{total:3d}/100  solvable puzzles {sat:2d}/50  {label}')
