"""Tor Designs by hand in Chromium, Firefox and WebKit (Safari's engine).
Real mouse and keys through Playwright; the app's own functions are only used to look, never to act.
Usage: python3 tests/browsers.py [chromium firefox webkit]"""
import json, sys, zipfile, io
from pathlib import Path
from playwright.sync_api import sync_playwright
import pypdf
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
Image.effect_noise((900, 1200), 60).convert('RGB').save('/tmp/tor-art.jpg')
def run(p, name):
    res, err, net = [], [], []
    def ok(what, good, note=''): res.append(bool(good)); print(f"  {'ok  ' if good else 'FAIL'} {what} {note}")
    b = getattr(p, name).launch(); print(f'{name} {b.version}')
    pg = b.new_context(viewport={'width': 1440, 'height': 860}, accept_downloads=True).new_page()
    pg.on('pageerror', lambda e: err.append(str(e))); pg.on('dialog', lambda d: d.accept()); pg.on('filechooser', lambda c: None)
    pg.on('request', lambda r: net.append(r.url) if r.url.startswith('http') else None)
    pg.goto((ROOT / 'index.html').as_uri()); pg.evaluate('()=>TorDesigns.ready'); pg.wait_for_timeout(400)
    k, m = pg.keyboard, pg.mouse
    pos = lambda x, y: pg.evaluate("([x,y])=>{const A=TorDesigns._app,l=A.renderer.spreadLayout[0],c=A.els.canvas.getBoundingClientRect();return [c.left+(l.x+x*72)*A.state.zoom+A.state.panX,c.top+(l.y+y*72)*A.state.zoom+A.state.panY]}", [x, y])
    def drag(a, z):
        a, z = pos(*a), pos(*z); m.move(*a); m.down()
        for i in range(1, 9): m.move(a[0]+(z[0]-a[0])*i/8, a[1]+(z[1]-a[1])*i/8)
        m.up()
    frames = lambda: pg.evaluate('()=>TorDesigns._app.doc.frames.map(f=>({k:f.kind,s:f.subKind,i:!!f.imageAssetId}))')
    dump = lambda: json.dumps(pg.evaluate('()=>TorDesigns.dump()'), sort_keys=True)
    def step(what, f):
        try: r = f(); ok(what, *(r if isinstance(r, tuple) else (r,)))
        except Exception as e: ok(what, False, str(e).split('\n')[0][:140]); k.press('Escape')
    def new():
        pg.get_by_text('New', exact=True).first.click(); pg.get_by_text('Create Document').click(); return len(frames()) == 0
    def text():
        k.press('t'); drag((.5, 6), (3, 8)); k.type('Hello from ' + name); k.press('Escape'); return ('Hello from ' + name) in dump()
    def pic():
        k.press('v'); m.click(*pos(5.8, 9.5)); k.press('f'); drag((.5, .5), (5, 4)); k.press('v'); m.click(*pos(2, 2))
        with pg.expect_file_chooser(timeout=5000) as c: k.press('Control+d')
        c.value.set_files('/tmp/tor-art.jpg'); pg.wait_for_timeout(1200)
        if not any(f['i'] for f in frames()): m.click(*pos(2, 2)); pg.wait_for_timeout(400)
        return any(f['i'] for f in frames())
    def balloon():
        k.press('v'); m.click(*pos(5.8, 9.5)); k.press('b'); drag((3.5, 6), (6, 7.2)); k.type('KEK'); k.press('Escape'); return any(f['s'] == 'balloon' for f in frames())
    def tails():
        bad = pg.evaluate('''()=>{const s=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x),X=(a,b,c,d)=>s(a,b,c)*s(a,b,d)<-1e-9&&s(c,d,a)*s(c,d,b)<-1e-9;let bad=0;
          for(const shape of ['speech-oval','speech-rounded','whisper'])for(let i=0;i<72;i++){const w=60+i*3,h=40+i*2,a=i*.0873,o=BalloonGeom.buildOutline({w,h,balloon:{shape,tails:[{tipX:w/2+Math.cos(a)*w,tipY:h/2+Math.sin(a)*h,ctrlX:w*.35,ctrlY:h+12,baseWidth:14}]}}),n=o.length;
            let x=0;for(let j=0;j<n;j++)for(let k=j+2;k<n;k++)if(!(j===0&&k===n-1)&&X(o[j],o[j+1],o[k],o[(k+1)%n]))x=1;bad+=x}return bad}''')
        return bad == 0, f'{216 - bad} of 216'
    def trail():
        return pg.evaluate('''()=>{const f={x:0,y:0,w:100,h:60,balloon:{shape:'thought',tails:[{tipX:30,tipY:110}]}},g={...f,balloon:{shape:'thought',tails:[]}},n=f=>PDFExporter._balloonPathCmds(f,0,0).split(' m').length;return n(f)-n(g)}''') == 3
    def undo():
        a = dump(); [k.press('Control+z') for _ in range(3)]; c = dump(); [k.press('Control+Shift+z') for _ in range(3)]; return a != c and dump() == a
    def save():
        a = dump()
        with pg.expect_download(timeout=8000) as d: pg.get_by_text('Save .tord', exact=True).click()
        d.value.save_as('/tmp/t.tord'); new(); assert dump() != a
        with pg.expect_file_chooser(timeout=5000) as c: pg.get_by_text('Open', exact=True).first.click()
        c.value.set_files('/tmp/t.tord'); pg.wait_for_timeout(1500); return dump() == a
    def idml():
        pg.get_by_text('Export IDML', exact=True).click(); pg.wait_for_timeout(300)
        with pg.expect_download(timeout=8000) as d: pg.locator('.modal-card .btn.primary').last.click()
        d.value.save_as('/tmp/t.idml'); z = zipfile.ZipFile('/tmp/t.idml'); return z.testzip() is None and z.namelist()[0] == 'mimetype'
    def pdf():
        pg.get_by_text('Export PDF', exact=True).click(); pg.select_option('#ex-prob', 'fix')
        with pg.expect_download(timeout=20000) as d: pg.click('#ex-go')
        d.value.save_as('/tmp/t.pdf'); t = pypdf.PdfReader('/tmp/t.pdf').pages[0].extract_text(); return ('Hello from ' + name) in t.replace('\n', ' ') and 'KEK' in t, repr(t[:60])
    def recover():
        balloon(); a = dump(); title = pg.evaluate('()=>TorDesigns._app.doc.title'); pg.wait_for_timeout(5000); pg.reload(); pg.evaluate('()=>TorDesigns.ready'); pg.wait_for_timeout(500)
        said = pg.locator('#top-banner').inner_text(); pg.click('#btn-recover-now', timeout=4000); pg.wait_for_timeout(1200); return dump() == a and title in said, title
    def sample():
        pg.get_by_text('Sample Comic', exact=True).click(); pg.wait_for_timeout(800); return pg.evaluate('()=>TorDesigns.dump().pages.length') == 8
    def openidml():
        with pg.expect_file_chooser(timeout=5000) as c: pg.get_by_text('Open', exact=True).first.click()
        c.value.set_files(str(ROOT / 'spec/idml/page-9modules.idml')); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'/tmp/tor-{name}.png'); n = len(frames()); return n >= 11, f'{n} frames'
    for w, f in [('new document', new), ('typing in a frame', text), ('placing a picture', pic), ('speech balloon', balloon), ('balloon tails never cross', tails), ('thought bubbles reach the PDF', trail), ('undo and redo', undo), ('save, close, open: identical', save), ('IDML out', idml), ('press PDF', pdf), ('comes back after a reload: identical', recover), ('sample comic', sample), ('IDML in', openidml)]: step(w, f)
    ok('no errors', not err, err[:2] or ''); ok('no network', not net, net[:2] or ''); b.close(); return all(res)
with sync_playwright() as p:
    good = [run(p, n) for n in (sys.argv[1:] or ['chromium', 'firefox', 'webkit'])]
sys.exit(not all(good))
