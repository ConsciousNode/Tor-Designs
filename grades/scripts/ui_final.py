import os,subprocess,json,time,statistics as st,base64
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    ud='/tmp/prof2';subprocess.run(['rm','-rf',ud]);H='file://'+os.environ['APP'];err=[]
    def op():
        cx=p.chromium.launch_persistent_context(ud,viewport={'width':1440,'height':860},accept_downloads=True);pg=cx.pages[0];pg.on('pageerror',lambda e:err.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.goto(H);pg.evaluate('TorDesigns.ready');pg.wait_for_timeout(300);return cx,pg
    cx,pg=op();E=pg.evaluate;k=pg.keyboard;m=pg.mouse
    pos=lambda x,y:pg.evaluate("([x,y])=>{const A=TorDesigns._app,pl=A.renderer.spreadLayout[0],c=A.els.canvas.getBoundingClientRect();return [c.left+(pl.x+x*72)*A.state.zoom+A.state.panX,c.top+(pl.y+y*72)*A.state.zoom+A.state.panY]}",[x,y])
    def drag(a,b,s=8):
        a,b=pos(*a),pos(*b);m.move(*a);m.down()
        for i in range(1,s+1):m.move(a[0]+(b[0]-a[0])*i/s,a[1]+(b[1]-a[1])*i/s)
        m.up()
    D=lambda:json.dumps(pg.evaluate('TorDesigns.dump()'),sort_keys=True)
    pg.get_by_text('New',exact=True).first.click();pg.get_by_text('Create Document').click();print('new doc pages',E('TorDesigns.dump().pages.length'))
    k.press('f');drag((.25,.25),(6.3,4));k.press('f');drag((.25,4.2),(6.3,9.9));k.press('v');m.click(*pos(3,2))
    with pg.expect_file_chooser() as fc:k.press('Control+d')
    fc.value.set_files('/tmp/art.jpg');pg.wait_for_timeout(1500);n=len(json.loads(D())['frames'])
    if not E("TorDesigns._app.doc.frames.some(f=>f.imageAssetId)"):m.click(*pos(3,2));pg.wait_for_timeout(300)
    print('picture in frame',E("TorDesigns._app.doc.frames.filter(f=>f.imageAssetId).length"),'frames',n)
    k.press('b');drag((1,5),(3.5,6.2));k.type('KEK, said the frog.');k.press('Escape');b=E("TorDesigns._app.doc.frames.find(f=>f.subKind=='balloon')");t=b['balloon']['tails'][0]
    k.press('v');m.click(*pos(2.2,5.6));drag(((b['x']+t['tipX'])/72,(b['y']+t['tipY'])/72),(5,8.5));print('tail',[round(v) for v in E("(()=>{const t=TorDesigns._app.doc.frames.find(f=>f.subKind=='balloon').balloon.tails[0];return [t.tipX,t.tipY]})()")])
    a=D();[k.press('Control+z') for _ in range(3)];c=D();[k.press('Control+Shift+z') for _ in range(3)];print('undo changed',a!=c,'redo restored',a==D())
    try:
        with pg.expect_download(timeout=4000) as d:k.press('Control+s')
        d.value.save_as('/tmp/s.tord');print('saved',d.value.suggested_filename)
    except Exception as e:print('save: no download',str(e)[:60])
    pg.get_by_text('Export IDML',exact=True).click();pg.wait_for_timeout(300);print('IDML warning:',pg.locator('.modal-card').inner_text()[:260].replace(chr(10),' / '))
    with pg.expect_download() as d:pg.locator('.modal-card .btn.primary').last.click()
    d.value.save_as('/tmp/s.idml');print('idml',d.value.suggested_filename)
    k.press('Control+e');pg.select_option('#ex-prob','fix')
    with pg.expect_download() as d:pg.click('#ex-go')
    d.value.save_as('/tmp/s.pdf');r=json.loads(subprocess.run(['python3','grader/check_pdf.py','/tmp/s.pdf','--press'],capture_output=True,text=True).stdout);print('press',r['press_failures'],[(i['w'],i['h'],i['cs']) for i in r['images']])
    pg.wait_for_timeout(5000);subprocess.run("pkill -9 -f 'user-data-dir=/tmp/prof2'",shell=True);time.sleep(1)
    try:cx.close()
    except Exception:pass
    cx,pg=op();print('banner',pg.locator('#top-banner').is_visible());pg.click('#btn-recover-now');pg.wait_for_timeout(1200);print('recovered identical',D()==a)
    if os.path.exists('/tmp/s.tord'):
        s=base64.b64encode(open('/tmp/s.tord','rb').read()).decode();pg.evaluate("s=>TorDesigns.openNative(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)",s);print('.tord identical',D()==a)
    pg.evaluate("""()=>{const T=TorDesigns;T.newDoc({w:6.625,h:10.25,pages:1,facing:false,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}});const I=[0,1,2].map(i=>T.addFrame({page:1,x:.3+i*2,y:.3,w:1.9,h:9.6,kind:'text'}));T.link(I[0],I[1]);T.link(I[1],I[2]);T.setText(I[0],Array.from({length:2000},(_,i)=>['frog','rope','lantern','harbour','kek'][i%5]).join(' '));T.setStyle(I[0],{size:8})}""")
    pg.keyboard.press('t');m=pg.mouse;m.click(*pos(1,2));x=[]
    for _ in range(50):x.append(pg.evaluate("()=>new Promise(r=>{const t=performance.now();document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'a',bubbles:true}));requestAnimationFrame(()=>setTimeout(()=>r(performance.now()-t)))})"))
    print('typing ms',round(st.median(x)));print('errors',err);cx.close()
