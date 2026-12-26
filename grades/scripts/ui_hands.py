from playwright.sync_api import sync_playwright
import subprocess,statistics as st,base64,json,os,time
H='/home/claude/tor/delivery-1/zip/tor-designs.html'
with sync_playwright() as p:
    ud='/tmp/prof';subprocess.run(['rm','-rf',ud]);cx=p.chromium.launch_persistent_context(ud,viewport={'width':1440,'height':860},accept_downloads=True);pg=cx.pages[0];err=[];net=[]
    def hook(pg):
        pg.on('pageerror',lambda e:err.append(str(e)));pg.on('console',lambda m:m.type=='error' and err.append(m.text));pg.on('request',lambda r:r.url.startswith('http') and net.append(r.url));pg.on('dialog',lambda d:(print('DIALOG',d.type),d.accept()))
    hook(pg);pg.goto('file://'+H);pg.evaluate('TorDesigns.ready');m=pg.mouse;k=pg.keyboard
    def drag(a,b,s=8):
        m.move(*a);m.down()
        for i in range(1,s+1):m.move(a[0]+(b[0]-a[0])*i/s,a[1]+(b[1]-a[1])*i/s)
        m.up()
    snap=lambda n:(pg.wait_for_timeout(200),pg.screenshot(path=f'shots/h_{n}.png'))
    D=lambda:pg.evaluate('TorDesigns.dump()')
    k.press('f');drag((406,152),(804,400));k.press('f');drag((406,410),(804,780));k.press('v');m.click(600,300)
    with pg.expect_file_chooser() as fc:k.press('Control+d')
    fc.value.set_files('/tmp/art.jpg');pg.wait_for_timeout(1200)
    k.press('b');drag((470,440),(650,530));k.type('KEK KEK KEK, said the frog on the rope.');snap('balloon')
    k.press('Escape');k.press('v');f=[q for q in D()['frames'] if q['kind']=='TextFrame'][0];print('balloon',f,list(D()['stories'].values()))
    a=pg.evaluate("(()=>{const f=TorDesigns._app.doc.frames.find(f=>f.subKind=='balloon');return [f.balloon,f.x,f.y,f.w,f.h]})()");print(a)
    z=64.7;ox,oy=390.5,135.2
    tx=ox+(a[1]+a[0]['tails'][0]['tipX'])/72*z;ty=oy+(a[2]+a[0]['tails'][0]['tipY'])/72*z;m.click(560,480);drag((tx,ty),(700,700));snap('tail');print('tail now',pg.evaluate("TorDesigns._app.doc.frames.find(f=>f.subKind=='balloon').balloon.tails[0]"))
    n0=len(D()['frames']);
    for _ in range(3):k.press('Control+z')
    n1=json.dumps(D());
    for _ in range(3):k.press('Control+Shift+z')
    print('undo/redo frames',n0,len(D()['frames']))
    k.press('Control+e');pg.wait_for_timeout(300);snap('export');print('modal',pg.locator('#modal-root').inner_text()[:500])
    bs=[b for b in pg.locator('#modal-root button').all() if 'xport' in b.inner_text()]
    bs[-1].click();pg.wait_for_timeout(500);snap('blocked');print('BLOCK MSG',pg.locator('#top-banner').inner_text()[:250]);k.press('Control+e') if not pg.locator('#modal-root').is_visible() else None;pg.wait_for_timeout(300)
    for s_ in pg.locator('#modal-root select').all():
        if 'Convert' in s_.inner_text():s_.select_option(index=1)
    bs=[b for b in pg.locator('#modal-root button').all() if 'xport' in b.inner_text()]
    with pg.expect_download() as dl:bs[-1].click()
    dl.value.save_as('/tmp/hands.pdf');print(subprocess.run('python3 grader/check_pdf.py /tmp/hands.pdf | head -30; pdftotext /tmp/hands.pdf -; gs -q -dNOPAUSE -dBATCH -sDEVICE=png16m -r80 -o shots/hands.png /tmp/hands.pdf',shell=True,capture_output=True,text=True).stdout[-700:])
    before=json.dumps(D(),sort_keys=True);pg.wait_for_timeout(5000)
    subprocess.run("pkill -9 -f 'user-data-dir=/tmp/prof'",shell=True);time.sleep(1)
    try:cx.close()
    except Exception:pass
    cx=p.chromium.launch_persistent_context(ud,viewport={'width':1440,'height':860});pg=cx.pages[0];hook(pg);pg.goto('file://'+H);pg.evaluate('TorDesigns.ready');pg.wait_for_timeout(500)
    print('banner:',pg.locator('#top-banner').inner_text()[:120]);snap('recover')
    if pg.locator('#btn-recover-now').count():pg.click('#btn-recover-now');pg.wait_for_timeout(1500);print('RECOVERED identical',json.dumps(pg.evaluate('TorDesigns.dump()'),sort_keys=True)==before,pg.evaluate("TorDesigns.effectivePpi(TorDesigns._app.doc.frames.find(f=>f.imageAssetId).id)"));snap('recovered')
    # native round trip
    print('native',pg.evaluate("""async()=>{const T=TorDesigns;const a=await T.saveNative();const d=JSON.stringify(T.dump());await T.openNative(a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength));const b=await T.saveNative();return [a.length,b.length,JSON.stringify(T.dump())==d]}"""))
    # sample exports
    pg.click('#btn-sample');pg.wait_for_timeout(500)
    for nm,o in (('press',{'preset':'press','onProblem':'fail'}),('book',{'preset':'proof','booklet':True})):
        try:
            r=pg.evaluate("async o=>{const u=await TorDesigns.exportPDF(o);let s='';for(let i=0;i<u.length;i+=9999)s+=String.fromCharCode(...u.subarray(i,i+9999));return btoa(s)}",o);open(f'/tmp/smp_{nm}.pdf','wb').write(base64.b64decode(r))
        except Exception as e:print(nm,'ERR',str(e)[:300])
    print(subprocess.run('python3 grader/check_pdf.py /tmp/smp_press.pdf --press | tail -4; pdfinfo /tmp/smp_book.pdf | grep Pages',shell=True,capture_output=True,text=True).stdout)
    # 8 labelled pages booklet
    r=pg.evaluate("""async()=>{const T=TorDesigns;T.newDoc({w:6.625,h:10.25,pages:8,facing:true,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}});for(let i=1;i<=8;i++){const f=T.addFrame({page:i,x:1,y:1,w:3,h:1,kind:'text'});T.setText(f,'PAGE'+i)}const u=await T.exportPDF({preset:'proof',booklet:true});let s='';for(let i=0;i<u.length;i+=9999)s+=String.fromCharCode(...u.subarray(i,i+9999));return btoa(s)}""");open('/tmp/bk.pdf','wb').write(base64.b64decode(r))
    for i in range(1,5):print('sheet',i,subprocess.run(['pdftotext','-layout','-f',str(i),'-l',str(i),'/tmp/bk.pdf','-'],capture_output=True,text=True).stdout.split())
    # speed: real screen
    j=base64.b64encode(open('/tmp/art.jpg','rb').read()).decode()
    pg.evaluate("""async j=>{const T=TorDesigns,B=Uint8Array.from(atob(j),c=>c.charCodeAt(0)).buffer;T.newDoc({w:6.625,h:10.25,pages:24,facing:true,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}});for(let p=1;p<=24;p++){const f=T.addFrame({page:p,x:-.125,y:-.125,w:6.875,h:10.5,kind:'picture'});await T.placePicture(f,B.slice(0),p+'.jpg');for(let b=0;b<12;b++){T._app.doc.addFramePt({pageId:T._app.doc.pages[p-1].id,x:30+(b%3)*140,y:30+(b>>2)*160,w:120,h:60,kind:'balloon',balloonShape:'speech-oval',fill:'[Paper]',stroke:'[Black]',text:'Balloon number '+b+' says kek.'})}}T._app.refreshAllUI()}""",j)
    snapT=[]
    for i in range(12):
        t=pg.evaluate("i=>new Promise(r=>{const t=performance.now();TorDesigns._app.goSpread(i+1);const c=document.getElementById('studio-canvas');c.getContext('2d').getImageData(5,5,1,1);requestAnimationFrame(()=>setTimeout(()=>r(performance.now()-t)))})",i);snapT.append(t)
    print('turn ms median',round(st.median(snapT)),'max',round(max(snapT)));snap('24')
    pg.evaluate("""()=>{const T=TorDesigns;T.newDoc({w:6.625,h:10.25,pages:1,facing:false,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}});const I=[0,1,2].map(i=>T.addFrame({page:1,x:.3+i*2,y:.3,w:1.9,h:9.6,kind:'text'}));T.link(I[0],I[1]);T.link(I[1],I[2]);T.setText(I[0],Array.from({length:2000},(_,i)=>['frog','rope','lantern','harbour','kek'][i%5]).join(' '));T.setStyle(I[0],{family:'EB Garamond',style:'Regular',size:8,composer:'paragraph',hyphenate:true,align:'justify'});window.I=I;T._app.state.editingTextFrameId=I[0];T._app.state.selectedIds=[I[0]]}""")
    t=[pg.evaluate("()=>new Promise(r=>{const t=performance.now();window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));document.getElementById('studio-canvas').getContext('2d').getImageData(5,5,1,1);requestAnimationFrame(()=>setTimeout(()=>r(performance.now()-t)))})") for _ in range(50)];print('type ms median',round(st.median(t)),'max',round(max(t)))
    print('err',err[:6],'net',net[:3]);cx.close()
