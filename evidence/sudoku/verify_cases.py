"""Second oracle: direct row-permutation complete enumeration and clue-match filtering."""
import json,itertools,hashlib
from pathlib import Path
HERE=Path(__file__).resolve().parent
units=[tuple(4*r+c for c in range(4)) for r in range(4)]
units += [tuple(4*r+c for r in range(4)) for c in range(4)]
units += [tuple(4*r+c for r in range(a,a+2) for c in range(b,b+2)) for a in (0,2) for b in (0,2)]
complete=[]
for rows in itertools.product(itertools.permutations('1234'),repeat=4):
    b=''.join(''.join(row) for row in rows)
    if all(len({b[i] for i in u})==4 for u in units[4:]):complete.append(b)
assert len(complete)==288 and complete==sorted(complete)
checked=0
for name in ('benchmark100.json','development12.json'):
    rows=json.loads((HERE/name).read_text());seen=set()
    for r in rows:
        p=r['puzzle'];assert len(p)==16 and all(c in '01234' for c in p) and p not in seen
        seen.add(p);sol=[b for b in complete if all(x=='0' or x==y for x,y in zip(p,b))]
        assert len(sol)==r['solution_count'] and (sol[0] if sol else None)==r['expected_first']
        conflict=any(len([p[i] for i in u if p[i]!='0'])!=len({p[i] for i in u if p[i]!='0'}) for u in units)
        assert conflict==r['direct_conflict']
        expected=('unique_sat' if len(sol)==1 else 'ambiguous_sat' if len(sol)>1 else 'direct_conflict_unsat' if conflict else 'latent_unsat')
        assert expected==r['kind'];checked+=1
receipt=dict(cases=checked,complete_boards=len(complete),all_counts_and_categories_verified=True,method='independent direct row permutation enumeration, no model')
print(json.dumps(receipt,indent=2));(HERE/'oracle-verification.json').write_text(json.dumps(receipt,indent=2)+'\n')
