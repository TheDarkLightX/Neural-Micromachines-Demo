"""Browser regression through the public static entry point; no model substitution."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os, threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.2',0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.2:{server.server_port}/'
checks=[]
def ok(name,condition=True):
    assert condition,name
    checks.append(name)
try:
  with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1360,'height':900})
    errs=[]; req=[]
    page.on('pageerror',lambda e:errs.append(str(e)))
    page.on('request',lambda r:req.append(r.url))
    page.goto(url)
    expect(page.locator('#compile')).to_be_visible()
    ok('No eager external model fetch',not any('huggingface.co' in x or '/api/' in x for x in req))
    page.click('#compile')
    expect(page.locator('#detail')).to_contain_text('512 of 512')
    expect(page.locator('#detail')).to_contain_text('b1fe19ea9a3d262c')
    ok('Original pattern compile and original hash')
    page.click('#p06');page.click('#compile')
    expect(page.locator('#detail')).to_contain_text('63b63db980a9a8f0')
    page.click('#undo')
    expect(page.locator('#detail')).to_contain_text('matches the earlier version exactly')
    ok('Original pattern edit and undo')
    page.click('#family-game',force=True)
    expect(page.locator('#wb-mode')).to_contain_text('not live')
    page.click('#win-maker_wins',force=True)
    page.click('#tie-highest_index',force=True)
    page.click('#compile')
    expect(page.locator('.status')).to_have_text('Opens at square 8.')
    page.click('#undo')
    expect(page.locator('#detail')).to_contain_text('Opens at square 0')
    ok('Original recorded Tic-Tac-Toe edit and undo')
    page.locator('#logic').scroll_into_view_if_needed()
    expect(page.locator('.verdict')).to_have_text('UNSAT')
    page.click('#rel-le',force=True)
    expect(page.locator('.verdict')).to_have_text('SAT')
    ok('Original bounded logic gallery control')
    expect(page.locator('#gallery article')).to_have_count(11)
    ok('Eleven gallery templates')
    for key,term in [('nim','196'),('dots','3,024'),('circuit','1,329'),('contract-loop','numerical certificate was refused'),('exact-multiplication','14.337s'),('graph-reasoning','296,960 / 296,960'),('qwen-sat','24/24'),('neural-adp','16,703,468')]:
        expect(page.locator('#'+key)).to_contain_text(term)
        ok(f'{key} evidence rendering')
    for id in ['tictactoe','nim','dots','circuit','contract-loop','exact-multiplication','qwen-sat','neural-adp']:
        loc=page.locator('#'+id+' video')
        loc.scroll_into_view_if_needed()
        loc.evaluate('(v)=>{v.muted=true;return v.play()}')
        page.wait_for_function(f"document.querySelector('#{id} video').currentTime>0.35")
        ok(f'{id}: video played, captions present',loc.locator('track').count()==1)
        loc.evaluate('(v)=>{v.textTracks[0].mode="hidden"}')
        page.wait_for_function(f"document.querySelector('#{id} video').textTracks[0].cues?.length>0")
        ok(f'{id}: caption cues loaded')
        loc.evaluate('(v)=>v.pause()')
    expected_links=10 if 'modelRepositoriesPublic = true' in (ROOT/'templates.mjs').read_text() else 0
    ok('HF release links match configured visibility',page.locator('a[href*="huggingface.co/danaedwards/"]').count()==expected_links)
    ok('All evidence links local files respond',page.evaluate("""async()=>{let links=[...document.querySelectorAll('#gallery .files a')].map(a=>a.getAttribute('href')).filter(u=>!u.startsWith('http'));let r=await Promise.all(links.map(u=>fetch(u,{method:'HEAD'})));return r.every(x=>x.ok)}"""))
    ok('No page script errors',not errs)
    screenshots=os.environ.get('GALLERY_SCREENSHOTS')
    if screenshots:
        page.locator('#graph-reasoning').scroll_into_view_if_needed()
        page.locator('#graph-reasoning').screenshot(path=str(Path(screenshots)/'graph-desktop.png'))
    for w in [320,360,390,600,768,901,1024,1360,1920]:
        mob=browser.new_page(viewport={'width':w,'height':844})
        mob.goto(url)
        expect(mob.locator('#gallery article')).to_have_count(11)
        ok(f'No horizontal overflow at {w}px',mob.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        for id in ['nim','dots','circuit','contract-loop','exact-multiplication','graph-reasoning','qwen-sat','neural-adp']:
            ok(f'{id} stays inside card at {w}px',mob.locator('#'+id).evaluate('el=>el.scrollWidth<=el.clientWidth+1'))
        if w in [390,1360] and os.environ.get('AXE_JS'):
            mob.add_script_tag(path=os.environ['AXE_JS'])
            violations=mob.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})))")
            ok(f'WCAG axe audit at {w}px: {violations}',not violations)
        if w==390 and screenshots:
            mob.locator('#graph-reasoning').screenshot(path=str(Path(screenshots)/'graph-mobile.png'))
            mob.locator('#exact-multiplication').screenshot(path=str(Path(screenshots)/'arithmetic-mobile.png'))
        mob.close()
    for f in ['live.html','sat.html','life-replay.html','sat-replay.html']:
        lab=browser.new_page(); errors=[]
        lab.on('pageerror',lambda e:errors.append(str(e)))
        r=lab.goto(url+f); lab.wait_for_timeout(200)
        ok('Earlier lab loads: '+f,r.ok and not errors)
        lab.close()
    browser.close()
  print(*checks,sep='\n');print(f'{len(checks)} browser checks passed')
finally:
    server.shutdown()
