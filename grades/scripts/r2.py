import os,json,random,base64,subprocess,re,io,glob,math,zipfile
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright
from PIL import Image
H=os.environ['APP'];b64=lambda f:base64.b64encode(open(f,'rb').read()).decode()
JS='''window.__b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;window.__e=u=>{let s='';u=new Uint8Array(u);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)}'''
N="TorDesigns.newDoc({w:6.625,h:10.25,pages:1,facing:false,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}})"
def props(z,k):
    out=[]
    for n in sorted(z.namelist()):
        if n.startswith(k) and n.endswith('.xml'):
            for e in ET.fromstring(z.read(n)).iter():
                if e.tag in('ParagraphStyle','CharacterStyle','ParagraphStyleRange','CharacterStyleRange'):out.append(e)
    return out
KEYS=['Tracking','HorizontalScale','VerticalScale','BaselineShift','FirstLineIndent','LeftIndent','RightIndent','SpaceBefore','SpaceAfter','Justification','KeepWithNext','KeepLinesTogether','PointSize','FillColor','FontStyle','Hyphenation']
with sync_playwright() as p:
    br=p.chromium.launch();cx=br.new_context(viewport={'width':1440,'height':860});pg=cx.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.goto('file://'+H);pg.evaluate(JS);pg.evaluate('TorDesigns.ready');E=pg.evaluate;k=pg.keyboard;m=pg.mouse
    def pos(x,y):return E("([x,y])=>{const A=TorDesigns._app,pl=A.renderer.spreadLayout[0],c=A.els.canvas.getBoundingClientRect();return [c.left+(pl.x+x*72)*A.state.zoom+A.state.panX,c.top+(pl.y+y*72)*A.state.zoom+A.state.panY]}",[x,y])
    pdf=lambda o,f:open(f,'wb').write(base64.b64decode(E('o=>TorDesigns.exportPDF(o).then(__e)',o)))
    # R2
    rnd=random.Random(77);ok=0;bad=[]
    for c in range(50):
        E(N);t=' '.join(rnd.choice(['kek','harbour','lantern','rope','frog,','naïve']) for _ in range(rnd.randint(4,40)));E("t=>{window.f=TorDesigns.addFrame({page:1,x:1,y:1,w:3,h:6,kind:'text'});TorDesigns.setText(f,t);TorDesigns.setStyle(f,{family:'EB Garamond',style:'Regular',size:12,align:'left'})}",t)
        k.press('Escape');k.press('t');m.click(*pos(1.6,1.08));k.press('Control+Home');cur=0;hist=[]
        for _ in range(8):
            a=rnd.choice(['type','bs','del','sel','right','left','enter','end'])
            if a=='type':s=rnd.choice(['X','oops','é!','Tor ']);k.type(s);t=t[:cur]+s+t[cur:];cur+=len(s)
            elif a=='bs' and cur:k.press('Backspace');t=t[:cur-1]+t[cur:];cur-=1
            elif a=='del' and cur<len(t):k.press('Delete');t=t[:cur]+t[cur+1:]
            elif a=='sel':
                n=min(rnd.randint(1,9),len(t)-cur);[k.press('Shift+ArrowRight') for _ in range(n)]
                if n:k.type('Z');t=t[:cur]+'Z'+t[cur+n:];cur+=1
            elif a=='right':n=min(rnd.randint(1,15),len(t)-cur);[k.press('ArrowRight') for _ in range(n)];cur+=n
            elif a=='left':n=min(rnd.randint(1,6),cur);[k.press('ArrowLeft') for _ in range(n)];cur-=n
            elif a=='enter':k.press('Enter');t=t[:cur]+'\n'+t[cur:];cur+=1
            elif a=='end':k.press('Control+End');cur=len(t)
            hist.append(a)
        g=list(E('TorDesigns.dump().stories').values())[0];ok+=g==t
        if g!=t and len(bad)<2:bad.append((hist,t[:80],g[:80]))
    print('R2',ok,'/50',bad)
    # cut/copy/paste, double click, burst undo
    E(N);E("()=>{window.f=TorDesigns.addFrame({page:1,x:1,y:1,w:4,h:2,kind:'text'});TorDesigns.setText(f,'one two three four');TorDesigns.setStyle(f,{family:'EB Garamond',style:'Regular',size:18,align:'left'})}");k.press('Escape');k.press('t');q=pos(1.62,1.12);m.click(*q);m.dblclick(*q);st=lambda:list(E('TorDesigns.dump().stories').values())[0]
    k.type('FROG');print('dblclick word replaced ->',repr(st()));k.press('Control+z');print('one undo ->',repr(st()));
    k.press('Control+End');k.press('Control+Shift+ArrowLeft');k.press('Control+x');a=st();k.press('Control+Home');k.press('Control+v');print('cut/paste',repr(a),'->',repr(st()))
    # R3
    E(N);E("async b=>{const f=TorDesigns.addFrame({page:1,x:-.125,y:-.125,w:6.875,h:10.5,kind:'picture'});await TorDesigns.placePicture(f,__b(b),'a.jpg')}",b64('/tmp/art.jpg') if os.path.exists('/tmp/art.jpg') else '')
    pdf({'preset':'press','onProblem':'fix'},'/tmp/r3.pdf');r=json.loads(subprocess.run(['python3','grader/check_pdf.py','/tmp/r3.pdf','--press'],capture_output=True,text=True).stdout);print('R3',r['images'],r['press_failures'])
    # R4 + multiply + image underneath
    def cmpx(setup,label,pts):
        E(N);E('async()=>{'+setup+'}');pdf({'preset':'press','onProblem':'fix'},'/tmp/a.pdf');pdf({'preset':'proof'},'/tmp/b.pdf');I=[]
        for f in 'ab':subprocess.run(f'gs -q -dNOPAUSE -dBATCH -sDEVICE=png16m -r72 -o /tmp/{f}.png /tmp/{f}.pdf',shell=True);I.append(Image.open(f'/tmp/{f}.png').convert('RGB'))
        r=json.loads(subprocess.run(['python3','grader/check_pdf.py','/tmp/a.pdf','--press'],capture_output=True,text=True).stdout)
        o=[]
        for x,y in pts:P=(int((x+.125)*72),int((y+.125)*72));u,v=I[0].getpixel(P),I[1].getpixel(P);o.append((u,v,max(abs(i-j) for i,j in zip(u,v))))
        print('R4',label,o,r['press_failures'],[(i['w'],i['h']) for i in r['images']])
    base="const T=TorDesigns;T.addSwatch({name:'K',space:'CMYK',values:[0,0,0,100]});T.addSwatch({name:'Y',space:'CMYK',values:[0,0,100,0]});T.addSwatch({name:'C',space:'CMYK',values:[100,0,0,0]});const a=T.addFrame({page:1,x:1,y:1,w:3,h:3,kind:'rect'}),b=T.addFrame({page:1,x:2,y:2,w:3,h:3,kind:'rect'});"
    P=[(3,3),(4.5,4.5),(1.4,1.4)]
    cmpx(base+"T.fill(a,'K');T.fill(b,'Y');T.setOpacity(b,.5)",'Y50 over K',P);cmpx(base+"T.fill(a,'C');T.fill(b,'Y');T.setOpacity(b,.5)",'Y50 over C',P);cmpx(base+"T.fill(a,'C');T.fill(b,'Y');T._app.doc.getFrameById(b).blendMode='Multiply'",'Multiply Y over C',P)
    # R6
    tot={};lost={};warn=[]
    for f in sorted(glob.glob('send/idml/*.idml')+glob.glob('held/*.idml')):
        E('b=>TorDesigns.openIDML(__b(b))',b64(f));open('/tmp/x.idml','wb').write(base64.b64decode(E('TorDesigns.saveIDML().then(__e)')))
        A,B=zipfile.ZipFile(f),zipfile.ZipFile('/tmp/x.idml')
        sa={e.get('Self'):e for e in props(A,'Resources/Styles')};sb={e.get('Self'):e for e in props(B,'Resources/Styles')}
        for s,e in sa.items():
            for q in KEYS:
                if e.get(q) is not None:
                    tot['style '+q]=tot.get('style '+q,0)+1
                    g=sb.get(s);v=g.get(q) if g is not None else None
                    try:same=v is not None and (v==e.get(q) or abs(float(v)-float(e.get(q)))<.01)
                    except ValueError:same=False
                    if not same:lost.setdefault('style '+q,[]).append((s.split('/')[-1][:20],e.get(q),v))
        def runs(Z):
            o=[]
            for n in sorted(Z.namelist()):
                if n.startswith('Stories/'):
                    R=ET.fromstring(Z.read(n));sid=[x for x in R if x.tag=='Story'][0].get('Self')
                    for pr in R.iter('ParagraphStyleRange'):
                        for cr in pr.iter('CharacterStyleRange'):
                            t=''.join((c.text or '') if c.tag=='Content' else '\n' for c in cr if c.tag in('Content','Br'))
                            for ch in t:o.append((sid,ch,{**{q:pr.get(q) for q in KEYS if pr.get(q)},**{q:cr.get(q) for q in KEYS if cr.get(q)}}))
            return o
        def by(o):
            d={}
            for s,c,a in o:d.setdefault(s,[]).append((c,a))
            return d
        ra,rb=by(runs(A)),by(runs(B))
        for s in ra:
            for (c,a),(c2,a2) in zip(ra[s],rb.get(s,[])):
                for q,v in a.items():
                    tot['char '+q]=tot.get('char '+q,0)+1
                    try:same=a2.get(q)==v or (a2.get(q) is not None and abs(float(a2[q])-float(v))<.01)
                    except ValueError:same=False
                    if not same:lost.setdefault('char '+q,[]).append((os.path.basename(f)[:16],v,a2.get(q)))
    for q in tot:print('R6',q,tot[q]-len(lost.get(q,[])),'/',tot[q],lost.get(q,[])[:2])
    # R7
    E('b=>TorDesigns.openIDML(__b(b))',b64('send/idml/interview.idml'));pdf({'preset':'proof'},'/tmp/r7.pdf');s=subprocess.run('qpdf --qdf --object-streams=disable /tmp/r7.pdf - | strings | grep -aE " (Tm|cm)$"',shell=True,capture_output=True,text=True).stdout
    print('R7 angles',sorted({round(math.degrees(math.atan2(float(l.split()[1]),float(l.split()[0]))),2) for l in s.splitlines() if len(l.split())==7}))
    pg.wait_for_timeout(200);pg.screenshot(path='shots/v2_interview.png')
    # R10
    for snap in(True,False):
        E(N);E("()=>{window.a=TorDesigns.addFrame({page:1,x:1,y:1,w:2,h:2,kind:'rect'});TorDesigns.addSwatch({name:'Q',space:'CMYK',values:[12,34,56,7]});TorDesigns.fill(a,'Q')}");k.press('Escape');k.press('v')
        cb=pg.locator('#ctx-snap');
        if cb.count():cb.set_checked(snap)
        a=pos(1.5,1.5);z=E('TorDesigns._app.state.zoom');m.move(*a);m.down();tx=a[0]-.75*72*z+3;m.move(a[0]-20,a[1]+5);m.move(tx,a[1]+30);m.up();print('R10 snap',snap,E('TorDesigns.dump().frames[0].x'))
    print('err',err[:4]);br.close()
