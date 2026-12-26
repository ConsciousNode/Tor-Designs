from playwright.sync_api import sync_playwright
import base64,subprocess,sys,json
sys.path.insert(0,'grader')
H='/home/claude/tor/delivery-1/zip/tor-designs.html'
with sync_playwright() as p:
    br=p.chromium.launch();pg=br.new_page(viewport={'width':1440,'height':860});pg.goto('file://'+H);pg.evaluate('TorDesigns.ready');E=pg.evaluate
    N="TorDesigns.newDoc({w:6.625,h:10.25,pages:1,facing:false,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}})"
    T=("The harbour master counted the lanterns twice, and then, because nobody had told him to stop, he counted them again. "*14)
    for comp in('single','paragraph'):
      for w in(1.8,3,5):
        E(N);r=E("([t,c,w])=>{const T=TorDesigns;const f=T.addFrame({page:1,x:.5,y:.5,w,h:9,kind:'text'});T.setText(f,t);T.setStyle(f,{family:'EB Garamond',style:'Regular',size:11,align:'justify',composer:c,hyphenate:true});return T.lines(T.dump().frames[0].story).map(l=>l.x+l.width-(.5+w))}",[T,comp,w]);print('justify overflow in:',comp,w,'max',round(max(r),4),'lines over .005:',sum(x>.005 for x in r),'/',len(r))
    pdfb=lambda o,n:open(n,'wb').write(base64.b64decode(E("async o=>{const u=await TorDesigns.exportPDF(o);let s='';for(let i=0;i<u.length;i+=9999)s+=String.fromCharCode(...u.subarray(i,i+9999));return btoa(s)}",o)))
    # actual ink right edge in pdf
    E(N);E("t=>{const T=TorDesigns;const f=T.addFrame({page:1,x:.5,y:.5,w:3,h:9,kind:'text'});T.setText(f,t);T.setStyle(f,{family:'EB Garamond',style:'Regular',size:11,align:'justify',composer:'paragraph',hyphenate:true})}",T);pdfb({'preset':'proof'},'/tmp/j.pdf')
    o=subprocess.run(['pdftotext','-bbox-layout','/tmp/j.pdf','-'],capture_output=True,text=True).stdout;import re
    X=[float(x)/72-.125 for x in re.findall(r'<line [^>]*xMax="([\d.]+)"',o)];print('PDF line right edges (frame edge 3.5):',sorted({round(x,2) for x in X})[-6:])
    # transparency over something in press fix
    E(N);E("()=>{const T=TorDesigns;T.addSwatch({name:'Blk',space:'CMYK',values:[0,0,0,100]});T.addSwatch({name:'Yel',space:'CMYK',values:[0,0,100,0]});const a=T.addFrame({page:1,x:1,y:1,w:3,h:3,kind:'rect'});T.fill(a,'Blk');const b=T.addFrame({page:1,x:2,y:2,w:3,h:3,kind:'rect'});T.fill(b,'Yel');T.setOpacity(b,.5)}")
    pdfb({'preset':'press','onProblem':'fix'},'/tmp/tr.pdf');pdfb({'preset':'proof'},'/tmp/tp.pdf')
    for f in('tr','tp'):subprocess.run(f'gs -q -dNOPAUSE -dBATCH -sDEVICE=png16m -r72 -o /tmp/{f}.png /tmp/{f}.pdf',shell=True)
    from PIL import Image
    for f in('tr','tp'):print(f,'overlap px',Image.open(f'/tmp/{f}.png').convert('RGB').getpixel((int(3.1*72),int(3.1*72))))
    # rotated text from interview
    E("s=>TorDesigns.openIDML(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)",base64.b64encode(open('send/idml/interview.idml','rb').read()).decode());print('rotated frame texts',E("TorDesigns._app.doc.frames.filter(f=>f.kind=='TextFrame').map(f=>[f.id,f.rotation,Math.round(f.x),TorDesigns.dump().stories[f.storyId]?.slice(0,30)])")[:4])
    br.close()
