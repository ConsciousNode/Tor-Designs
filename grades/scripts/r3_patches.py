import os,subprocess,json,base64
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    br=p.chromium.launch();cx=br.new_context(viewport={'width':1440,'height':860},accept_downloads=True);pg=cx.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.goto('file://'+os.environ['APP']);E=pg.evaluate;E('TorDesigns.ready');k=pg.keyboard;m=pg.mouse
    pos=lambda x,y:E("([x,y])=>{const A=TorDesigns._app,pl=A.renderer.spreadLayout[0],c=A.els.canvas.getBoundingClientRect();return [c.left+(pl.x+x*72)*A.state.zoom+A.state.panX,c.top+(pl.y+y*72)*A.state.zoom+A.state.panY]}",[x,y])
    print('badge',pg.locator('#version-badge').inner_text())
    E("TorDesigns.newDoc({w:6.625,h:10.25,pages:8,facing:true,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}});for(let i=1;i<=8;i++){const f=TorDesigns.addFrame({page:i,x:1,y:1,w:3,h:1,kind:'text'});TorDesigns.setText(f,'PAGE'+i)}")
    def export(fmt='pdf-press',prob='fail',lay='single'):
        k.press('Escape');k.press('Control+e');pg.select_option('#ex-fmt',fmt);pg.select_option('#ex-prob',prob);pg.select_option('#ex-layout',lay)
        try:
            with pg.expect_download(timeout=8000) as d:pg.click('#ex-go')
            d.value.save_as('/tmp/e.pdf');E("()=>TorDesigns._app._closeModal()");return 'saved '+d.value.suggested_filename
        except Exception:
            t=pg.locator('#ex-report').inner_text();E("()=>TorDesigns._app._closeModal()");return 'BLOCKED '+t[:130]
    print(export(lay='booklet'));print([subprocess.run(['pdftotext','-layout','-f',str(i),'-l',str(i),'/tmp/e.pdf','-'],capture_output=True,text=True).stdout.split() for i in range(1,5)])
    print(export(lay='spreads'),subprocess.run('pdfinfo /tmp/e.pdf | grep Pages',shell=True,capture_output=True,text=True).stdout.strip())
    E("()=>{const T=TorDesigns;T.addSwatch({name:'R',space:'RGB',values:[255,0,0]});window.r=T.addFrame({page:1,x:1,y:3,w:2,h:2,kind:'rect'});T.fill(r,'R')}")
    print(export());print(export(prob='fix'),json.loads(subprocess.run(['python3','grader/check_pdf.py','/tmp/e.pdf','--press'],capture_output=True,text=True).stdout)['press_failures'])
    # blend through the panel
    k.press('v');m.click(*pos(2,4));pg.locator('[data-panel=properties]').click();pg.select_option('#p-blend','Multiply');print('blend',E("TorDesigns._app.doc.getFrameById(r).blendMode"),export('pdf-proof'),subprocess.run('strings /tmp/e.pdf | grep -o "/BM /[A-Za-z]*"|head -1',shell=True,capture_output=True,text=True).stdout.strip())
    # shift+enter, overset + preflight
    k.press('Escape');k.press('t');a,b=pos(.6,6),pos(1.6,6.4);m.move(*a);m.down();m.move(*b,steps=5);m.up();k.type('one');k.press('Shift+Enter');k.type('two é — and far too much for this wee frame to hold, kek');s=E("Object.values(TorDesigns.dump().stories).slice(-1)[0]");sid=E("Object.keys(TorDesigns.dump().stories).slice(-1)[0]")
    print(repr(s),E("s=>TorDesigns.lines(s).map(l=>l.text)",sid));k.press('Escape');print(pg.locator('#st-pf-btn').inner_text());pg.click('#st-pf-btn');print(pg.locator('.pf-item').all_inner_texts()[:3]);pg.locator('.pf-item').first.click();print('jumped to',E("TorDesigns._app.state.selectedIds"),err);br.close()
