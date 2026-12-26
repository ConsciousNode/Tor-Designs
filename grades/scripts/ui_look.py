from playwright.sync_api import sync_playwright
import base64,subprocess
H='/home/claude/tor/delivery-1/zip/tor-designs.html'
with sync_playwright() as p:
    br=p.chromium.launch();cx=br.new_context(viewport={'width':1440,'height':860});pg=cx.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)));m=pg.mouse;k=pg.keyboard
    pg.goto('file://'+H);pg.evaluate('TorDesigns.ready')
    pg.evaluate("s=>TorDesigns.openIDML(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)",base64.b64encode(open('/home/claude/tor/send/idml/interview.idml','rb').read()).decode());pg.wait_for_timeout(500);pg.screenshot(path='shots/idml1.png')
    pg.evaluate("s=>TorDesigns.openIDML(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)",base64.b64encode(open('/home/claude/tor/held/magazineA-courrier-des-lecteurs-3pages.idml','rb').read()).decode());pg.wait_for_timeout(500);pg.screenshot(path='shots/idml2.png')
    # overlap balloons + script + middle-of-text editing
    pg.evaluate("TorDesigns.newDoc({w:6.625,h:10.25,pages:1,facing:false,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}})");pg.wait_for_timeout(200)
    def drag(a,b,s=6):
        m.move(*a);m.down()
        for i in range(1,s+1):m.move(a[0]+(b[0]-a[0])*i/s,a[1]+(b[1]-a[1])*i/s)
        m.up()
    k.press('b');drag((430,200),(600,290));k.type('One balloon with rather more words in it than can fit in the space he drew for it, does it grow?');k.press('Escape');k.press('b');drag((560,250),(740,340));k.type('Overlap');k.press('Escape')
    pg.click('text=Script');pg.fill('#scr-in','PAGE ONE\nPANEL 2\nTOR: Hello\nCAPTION: Later that night...\nSFX: KRAKOOM\nFROG (whispering): kek\nsome stray note');pg.click('#scr-parse')
    print(pg.locator('#panel-body').inner_text())
    rows=pg.locator('[data-scrid]');
    for i,y in ((2,450),(3,560),(4,680),(5,760)):
        if i<rows.count():pg.locator('[data-scrid]').nth(i).click();m.click(600,y);pg.wait_for_timeout(100)
    pg.screenshot(path='shots/script.png')
    print([ (f['subKind'],f['h']) for f in pg.evaluate("TorDesigns._app.doc.frames.map(f=>({subKind:f.subKind,h:f.h}))")],pg.evaluate("TorDesigns.preflight()"),err)
    # does J/overlap join, type shift+b / selection of 'spread' next
    # wrong files
    for nm,b in (('trunc.idml',open('/home/claude/tor/send/idml/interview.idml','rb').read()[:30000]),('empty.idml',b'')):
        print(nm,pg.evaluate("s=>TorDesigns.openIDML(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer).then(()=>'OPENED',e=>e.message)",base64.b64encode(b).decode()))
    br.close()
