"""Frozen permissive semantic scoring: any valid clue-respecting SAT grid or clear UNSAT."""
import re
UNITS=[tuple(4*r+c for c in range(4)) for r in range(4)]
UNITS += [tuple(4*r+c for r in range(4)) for c in range(4)]
UNITS += [tuple(4*r+c for r in range(a,a+2) for c in range(b,b+2)) for a in (0,2) for b in (0,2)]
def valid_solution(s,puzzle):
    return len(s)==16 and all(ch in '1234' for ch in s) and all(x=='0' or x==y for x,y in zip(puzzle,s)) and all({s[i] for i in u}==set('1234') for u in UNITS)
def candidate_grids(text):
    # Maximal runs of 1..4 separated by formatting punctuation and whitespace.
    # Permit a valid complete 16-digit substring, generous to base model formatting.
    for m in re.finditer(r'(?<![0-9])(?:[1-4][\s,;|/.:\[\](){}-]*){15,}[1-4](?![0-9])',text):
        d=''.join(x for x in m.group() if x in '1234')
        for i in range(len(d)-15):yield d[i:i+16]
def says_unsat(text):
    p=r'\b(?:unsat(?:isfiable)?|no (?:valid )?(?:solution|completion)|(?:cannot|can.t) be solved|not solvable|impossible)\b'
    for m in re.finditer(p,text,re.I):
        if not re.search(r'\b(?:not|never)\s*$',text[max(0,m.start()-16):m.start()],re.I):return True
    return False
def score_text(text,row):
    grids=list(dict.fromkeys(candidate_grids(text)))
    valid=[s for s in grids if valid_solution(s,row['puzzle'])]
    unsat=says_unsat(text)
    sat=row['solution_count']>0
    return dict(pass_=bool(valid) if sat else bool(unsat),valid_grid=valid[0] if valid else None,unsat_statement=bool(unsat),candidate_grids=len(grids))
def score_typed(answer,row):
    sat=row['solution_count']>0
    return valid_solution(answer,row['puzzle']) if sat else answer=='UNSAT'
