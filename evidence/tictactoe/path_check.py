"""Independent exact no-loss checker over *observed stock model move tokens*.

No heuristic, minimax or compiler code is used in replay verification. Human
moves branch over every empty cell; model moves are fixed by observed token.
"""
import hashlib,json
if not __debug__:raise RuntimeError("Do not disable verification assertions")
from functools import lru_cache
from pathlib import Path
LINES=((0,1,2),(3,4,5),(6,7,8),(0,3,6),(1,4,7),(2,5,8),(0,4,8),(2,4,6))
EMPTY=(0,)*9
def bstr(b):return ''.join(str(x)for x in b)
def terminal(b):
 x=any(all(b[i]==1 for i in L)for L in LINES);o=any(all(b[i]==2 for i in L)for L in LINES)
 assert not(x and o),'illegal simultaneous winners along legal game'
 return 1 if x else 2 if o else 3 if all(b) else 0

def game_tree(ai,choose):
 seen=set();ai_turn=set();human_turn=set();terminal_boards=set()
 @lru_cache(None)
 def walk(b):
  seen.add(bstr(b));t=terminal(b)
  if t:
   terminal_boards.add(bstr(b));return (int(t==ai),int(t==3),int(t==3-ai))
  assert b.count(1) in (b.count(2),b.count(2)+1)
  p=1 if b.count(1)==b.count(2) else 2
  if p==ai:
   ai_turn.add(bstr(b));move=choose(b);assert type(move)==int and 0<=move<9 and b[move]==0,(b,move)
   moves=[move]
  else:
   human_turn.add(bstr(b));moves=[i for i,x in enumerate(b)if x==0]
  outcomes=[walk(b[:i]+(p,)+b[i+1:])for i in moves]
  return tuple(sum(row[j]for row in outcomes)for j in range(3))
 win,draw,loss=walk(EMPTY)
 return {'ai_role':'X'if ai==1 else 'O','unique_ai_turn_boards':len(ai_turn),'unique_human_turn_boards':len(human_turn),'unique_terminal_boards':len(terminal_boards),'unique_all_boards':len(seen),'terminal_game_paths':win+draw+loss,'ai_win_paths':win,'draw_paths':draw,'ai_loss_paths':loss,'ai_turn_boards':sorted(ai_turn),'terminal_boards':sorted(terminal_boards)}
def verify(path):
 d=json.loads(Path(path).read_text());obs=d['observations'];assert len(obs)==len({r['board']for r in obs})
 entries={r['board']:r for r in obs}
 assert all(len(k)==9 and all(t in '012'for t in k)for k in entries)
 assert all(r['single_token_id']==r['batch_token_id'] and r['single_token_id']==r['expected_token_id'] for r in obs)
 def choose(b):
  r=entries.get(bstr(b));assert r is not None,'missing neural action witness'
  t=r['single_token_id'];assert 32<=t<=40,'unexpected non-move token';return t-32
 a=[game_tree(ai,choose)for ai in (1,2)]
 assert all(x['ai_loss_paths']==0 for x in a),'defeating path exists'
 # No hidden untested live state; the observed action map is exactly the union.
 ai_boards=set().union(*(set(x['ai_turn_boards'])for x in a));terminal_boards=set().union(*(set(x['terminal_boards'])for x in a))
 assert set(entries)==ai_boards|terminal_boards
 for b in terminal_boards:
  t=terminal(tuple(map(int,b)));expected={1:72,2:63,3:45}[t]
  assert entries[b]['single_token_id']==expected,'wrong terminal status token'
 r={'verified':True,'actual_full_model_sha256':d['actual_full_model_sha256'],'actual_model_observation_sha256':hashlib.sha256(Path(path).read_bytes()).hexdigest(),'all_unique_ai_turn_boards':len(ai_boards),'all_unique_terminal_boards':len(terminal_boards),'replayed_unique_boards':len(entries),'ai_roles':a,'human_branching':'every empty legal cell, stop on first line or filled draw','proof_scope':'finite exhaustive game tree driven by actual stock model observation map, fresh canonical board context, tested FP32 CPU schedule; independent checker imports no solver or model'}
 return r
if __name__=='__main__':
 import sys
 r=verify(sys.argv[1]);print(json.dumps(r,indent=2));assert r['verified']
