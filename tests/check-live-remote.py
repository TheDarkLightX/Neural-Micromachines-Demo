"""Exercise explicit remote-download flow with an actual pinned checkpoint served from loopback.
This is a transport/UI fixture, not a claim about a public HF URL or CDN CORS.
The release configuration on disk is not altered.
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import json,os,threading
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parent.parent;MODEL=Path(os.environ['MODEL_PATH']).resolve()
assert MODEL.stat().st_size==339867520
count=0
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  global count
  if self.path=='/tictactoe-live-config.mjs':
   data=f"export const REMOTE_RELEASE=Object.freeze({{enabled:true,url:'http://127.0.0.2:{self.server.server_port}/test-exact-model.safetensors'}});".encode()
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
  elif self.path=='/test-exact-model.safetensors':
   count+=1;self.send_response(200);self.send_header('Content-Type','application/octet-stream');self.send_header('Content-Length',str(MODEL.stat().st_size));self.end_headers()
   with MODEL.open('rb') as f:
    while chunk:=f.read(1024*1024):self.wfile.write(chunk)
  else:super().do_GET()
server=ThreadingHTTPServer(('127.0.0.2',0),partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.2:{server.server_port}/'
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  page=b.new_page(viewport={'width':1360,'height':900})
  page.goto(url+'tictactoe-live.html')
  expect(page.locator('#load-remote')).to_be_enabled()
  assert count==0,'A model request happened before explicit consent'
  page.click('#load-remote')
  expect(page.locator('#live-mode')).to_contain_text('Live: real model loaded',timeout=180000)
  assert count==1,'Unexpected model request count'
  expect(page.locator('#load-status')).to_contain_text('4/4 actual model self-checks passed.')
  page.click('#cell-4')
  expect(page.locator('#actual-token')).to_contain_text('Actual token 32 → cell 0',timeout=90000)
  result={'scope':'Controlled opt-in network transport, actual exact checkpoint served by loopback fixture, public repository not contacted. The shipped configuration stayed gated. Public CDN/CORS requires testing after authorized publication.','before_click_requests':0,'after_click_requests':count,'model_bytes':MODEL.stat().st_size,'self_checks':4,'actual_move':page.locator('#actual-token').inner_text()}
  print(json.dumps(result,indent=2))
  if os.environ.get('REMOTE_TEST_RECEIPT'):Path(os.environ['REMOTE_TEST_RECEIPT']).write_text(json.dumps(result,indent=2)+'\n')
  page.click('#unload');b.close()
finally:server.shutdown()
