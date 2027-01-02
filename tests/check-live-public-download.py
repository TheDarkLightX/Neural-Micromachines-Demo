"""Real anonymous browser download from the publicly authorized revision, opt-in only.
Requires a working Internet connection; no credentials or model fixtures.
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import json,os,threading
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parent.parent
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.2',0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.2:{server.server_port}/'
remote=[];failed=[];responses=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  page=b.new_page(viewport={'width':1360,'height':900})
  page.on('request',lambda r:remote.append(r.url) if not r.url.startswith(url) else None)
  page.on('requestfailed',lambda r:failed.append({'url':r.url.split('?')[0],'reason':r.failure}))
  page.on('response',lambda r:responses.append({'url':r.url.split('?')[0],'status':r.status}) if not r.url.startswith(url) else None)
  page.goto(url+'tictactoe-live.html')
  expect(page.locator('#load-remote')).to_be_enabled()
  assert not remote
  page.click('#load-remote')
  page.wait_for_function("document.querySelector('#live-mode').textContent.includes('Live: real model loaded')||document.querySelector('#load-status').classList.contains('error')",timeout=360000)
  assert 'Live: real model loaded' in page.locator('#live-mode').inner_text(),{'status':page.locator('#load-status').inner_text(),'failed':failed,'responses':responses}
  expect(page.locator('#load-status')).to_contain_text('4/4 actual model self-checks passed.')
  page.click('#cell-4')
  expect(page.locator('#actual-token')).to_contain_text('Actual token 32 → cell 0',timeout=90000)
  result={'scope':'Actual anonymous browser network download from approved immutable public HF revision; full file hash verified, actual stock WASM worker inference; no credentials or fixture.','before_click_remote_requests':0,'after_click_remote_requests':len(remote),'responses':responses,'self_checks':4,'actual_move':page.locator('#actual-token').inner_text()}
  print(json.dumps(result,indent=2))
  if os.environ.get('PUBLIC_TEST_RECEIPT'):Path(os.environ['PUBLIC_TEST_RECEIPT']).write_text(json.dumps(result,indent=2)+'\n')
  page.click('#unload');b.close()
finally:server.shutdown()
