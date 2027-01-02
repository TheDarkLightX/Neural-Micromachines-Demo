"""Real browser integration test. Pass the exact local edited checkpoint as MODEL_PATH."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import json,os,re,threading,tempfile
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parent.parent
MODEL=Path(os.environ['MODEL_PATH']).resolve()
assert MODEL.stat().st_size==339867520
OBS={x['board']:x['single_token_id'] for x in json.loads((ROOT/'evidence/tictactoe/observations.json').read_text())['observations']}
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.2',0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.2:{server.server_port}/'
winning=((0,1,2),(3,4,5),(6,7,8),(0,3,6),(1,4,7),(2,5,8),(0,4,8),(2,4,6))
def terminal(board):
 for p in '12':
  if any(all(board[i]==p for i in row) for row in winning):return p
 return '=' if '0' not in board else None
checks=[];outputs=[]
def ok(n,c=True):
 assert c,n
 checks.append(n)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  page=b.new_page(viewport={'width':1360,'height':900});req=[];errs=[]
  page.on('request',lambda r:req.append(r.url));page.on('pageerror',lambda e:errs.append(str(e)))
  page.goto(url)
  page.get_by_role('link',name='Try live Tic-Tac-Toe').click()
  expect(page.locator('#cell-0')).to_be_disabled()
  if re.search(r'enabled:\s*false',(ROOT/'tictactoe-live-config.mjs').read_text()):expect(page.locator('#load-remote')).to_be_disabled()
  ok('Live entry and no remote model request on page load',not any('huggingface' in u or 'neural-tictactoe.wasm' in u for u in req))
  page.locator('#checkpoint').set_input_files({'name':'wrong.safetensors','mimeType':'application/octet-stream','buffer':b'wrong'})
  page.click('#load-local');expect(page.locator('#load-status')).to_contain_text('exact 339,867,520-byte')
  ok('Wrong-sized file refused, game disabled',page.locator('#cell-0').is_disabled())
  with tempfile.TemporaryDirectory() as tmp:
   fake=Path(tmp)/'wrong.safetensors'
   with fake.open('wb') as f:f.truncate(339867520)
   page.locator('#checkpoint').set_input_files(str(fake))
   page.click('#load-local')
   expect(page.locator('#load-status')).to_contain_text('Model hash does not match',timeout=120000)
   ok('Same-sized wrong hash refused, no model move',page.locator('#cell-0').is_disabled())
  page.locator('#checkpoint').set_input_files(str(MODEL))
  page.click('#load-local');expect(page.locator('#live-mode')).to_contain_text('Live: real model loaded',timeout=180000)
  expect(page.locator('#load-status')).to_contain_text('4/4 actual model self-checks passed.')
  ok('Actual 317-tensor browser worker admitted exact file and four measured self-checks')
  def getboard():
   return ''.join({'empty':'0','X':'1','O':'2'}[page.locator('#cell-'+str(i)).get_attribute('aria-label').split(', ')[1]] for i in range(9))
  def observed(before):
   expect(page.locator('#game-status')).not_to_have_text('The actual model is thinking…',timeout=90000)
   token=int(re.search(r'Actual token (\d+)',page.locator('#actual-token').inner_text()).group(1))
   assert token==OBS[before],(before,token,OBS[before])
   outputs.append({'board':before,'token':token,'display':page.locator('#actual-token').inner_text()})
   return getboard()
  for role in ['1','2']:
   if role=='2':
    page.locator('#model-first').check(force=True)
    board=observed('000000000')
   else:board=getboard()
   first=True
   while not terminal(board):
    empty=[i for i,v in enumerate(board) if v=='0']
    # A deterministic human test sequence; never used in the actual app.
    i=4 if first and 4 in empty else empty[0];first=False
    before=board[:i]+role+board[i+1:]
    page.click('#cell-'+str(i))
    if terminal(before):board=getboard();break
    board=observed(before)
   assert terminal(board)!=role,board
   ok('Complete actual live game in role '+role)
  ok('Actual moves agree with independent stock observations',len(outputs)>=4)
  ok('No recorded policy fetch or external network during live inference',not any('observations.json' in u or '/evidence/tictactoe/moves.json' in u or not u.startswith(url) for u in req))
  ok('No page errors',not errs)
  if os.environ.get('AXE_JS'):
   page.add_script_tag(path=os.environ['AXE_JS'])
   v=page.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(x=>x.id))")
   ok('Desktop WCAG axe audit: '+str(v),not v)
  shots=os.environ.get('GALLERY_SCREENSHOTS')
  if shots:page.locator('#live-game').screenshot(path=str(Path(shots)/'ttt-live-desktop.png'))
  page.set_viewport_size({'width':390,'height':844})
  ok('Mobile live board has no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  if os.environ.get('AXE_JS'):
   v=page.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(x=>x.id))")
   ok('Mobile WCAG axe audit: '+str(v),not v)
  if shots:page.locator('#live-game').screenshot(path=str(Path(shots)/'ttt-live-mobile.png'))
  page.click('#unload');expect(page.locator('#live-mode')).to_have_text('Model not loaded')
  ok('Unload terminates worker and disables play',page.locator('#cell-0').is_disabled())
  b.close()
 result={'checks':checks,'actual_browser_moves':outputs,'browser': 'Chromium actual WebAssembly SIMD worker', 'remote_download':'gated pending authorized public release','scope':'Two complete actual browser games, both player roles; expected outputs looked up in test only after actual response. No recorded-policy fetch. Not an exhaustive device qualification.'}
 if os.environ.get('LIVE_BROWSER_RECEIPT'):Path(os.environ['LIVE_BROWSER_RECEIPT']).write_text(json.dumps(result,indent=2)+'\n')
 print(*checks,sep='\n');print(len(checks),'checks passed,',len(outputs),'actual game moves')
finally:server.shutdown()
