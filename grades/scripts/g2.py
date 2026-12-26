import json,os,sys,subprocess,base64,random,io,time,re,statistics as st
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
H=os.environ.get('APP','/home/claude/tor/delivery-1/zip/tor-designs.html')
JS='''window.__b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;window.__e=u=>{let s='';u=new Uint8Array(u);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)}'''
NEW="TorDesigns.newDoc({w:6.625,h:10.25,pages:%d,facing:%s,bleed:0.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}})"
def chk(b,press=True,n='x'):
    f=f'/tmp/g_{n}.pdf';open(f,'wb').write(b);r=subprocess.run(['python3','grader/check_pdf.py',f]+(['--press'] if press else []),capture_output=True,text=True);
    return json.loads(r.stdout) if r.stdout else {'press_failures':['checker crash '+r.stderr[-300:]]}
def img(mode,size,fmt,**k):
    im=Image.effect_noise(size,80).convert('L') if mode!='1' else Image.effect_noise(size,80).convert('1');im=im.convert(mode) if mode in('1','L') else Image.merge(mode,[Image.effect_noise(size,60+20*i) for i in range(len(mode))])
    b=io.BytesIO();im.save(b,fmt,**k);return b.getvalue()
with sync_playwright() as p:
    br=p.chromium.launch();cx=br.new_context();pg=cx.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.on('console',lambda m:m.type=='error' and err.append(m.text))
    pg.goto('file://'+H);pg.evaluate(JS);pg.evaluate('TorDesigns.ready')
    E=pg.evaluate
    pdf=lambda o:base64.b64decode(E('o=>TorDesigns.exportPDF(o).then(__e)',o))
    TXT="The quick brown fox, having finished off the last of the coffee, sat down & wrote AVATAR in office affluent flourish.\nSecond paragraph: naïve café “quotes” — done."
    E(NEW%(2,'true'))
    E('''t=>{const T=TorDesigns;T.addSwatch({name:'Q',space:'CMYK',values:[12,34,56,7]});window.a=T.addFrame({page:1,x:.5,y:.5,w:3,h:4,kind:'text'});T.setText(a,t);T.setStyle(a,{family:'EB Garamond',style:'Regular',size:14,align:'justify',composer:'paragraph',hyphenate:true,fill:'[Black]'});window.r=T.addFrame({page:1,x:4,y:1,w:2,h:2,kind:'rect'});T.fill(r,'Q');window.pc=T.addFrame({page:2,x:1,y:1,w:3,h:3,kind:'picture'})}''',TXT)
    jc=img('CMYK',(900,900),'JPEG',quality=88);b=lambda x:base64.b64encode(x).decode()
    print('place cmyk',E('async b=>TorDesigns.placePicture(pc,__b(b),"c.jpg")',b(jc)),'ppi',E('TorDesigns.effectivePpi(pc)'))
    pr=pdf({'preset':'press','onProblem':'fail'});c=chk(pr,n='press');print('G6',c['press_failures'],c['version'],c['outputintent'],'G8',c['pages'][0]);print('G12 jpeg bytes kept',jc in pr,c['images'])
    s=subprocess.run('qpdf --qdf --object-streams=disable /tmp/g_press.pdf - | strings | grep -aE "0?\\.12[0-9]* 0?\\.34[0-9]* 0?\\.56[0-9]* 0?\\.07[0-9]* k"|head -2',shell=True,capture_output=True,text=True).stdout;print('G9',s.strip())
    tx=subprocess.run(['pdftotext','-f','1','-l','1','/tmp/g_press.pdf','-'],capture_output=True,text=True).stdout;N=lambda s:re.sub(r'[\s\-\u00ad]','',s);print('G10',N(tx)==N(TXT));  N(tx)==N(TXT) or print(repr(tx),)
    print('gs',subprocess.run('gs -q -dNOPAUSE -dBATCH -sDEVICE=png16m -r60 -o /tmp/g_%d.png /tmp/g_press.pdf',shell=True,capture_output=True,text=True).stdout[:300])
    # G7
    for nm,setup in(('rgb',"TorDesigns.addSwatch({name:'R',space:'RGB',values:[255,0,0]});TorDesigns.fill(r,'R')"),('opacity',"TorDesigns.setOpacity(r,.5)")):
        E(NEW%(1,'false'));E("()=>{window.r=TorDesigns.addFrame({page:1,x:1,y:1,w:2,h:2,kind:'rect'});TorDesigns.addSwatch({name:'Q',space:'CMYK',values:[12,34,56,7]});TorDesigns.fill(r,'Q')}");E('()=>{'+setup+'}')
        m=E("TorDesigns.exportPDF({preset:'press',onProblem:'fail'}).then(()=>'NO REJECT',e=>e.message)");c=chk(pdf({'preset':'press','onProblem':'fix'}),n='fix_'+nm);print('G7',nm,'| fail->',m[:200],'| id named',str(E('r')) in m,'| fix->',c['press_failures'],c['images'])
    # tiffs
    E(NEW%(1,'false'));
    for nm,by,exp in[('1bit',img('1',(1200,1800),'TIFF',compression='group4'),''),('1bit-raw',img('1',(1200,1800),'TIFF'),'1bit'),('1bit-packbits',img('1',(1200,1800),'TIFF',compression='packbits'),'1bit'),('gray lzw',img('L',(600,600),'TIFF',compression='tiff_lzw'),'gray'),('cmyk lzw',img('CMYK',(600,600),'TIFF',compression='tiff_lzw'),'cmyk'),('rgb deflate',img('RGB',(600,600),'TIFF',compression='tiff_adobe_deflate'),'rgb'),('png',img('RGB',(600,600),'PNG'),'rgb')]:
        r=E("async b=>{const T=TorDesigns;const f=T.addFrame({page:1,x:1,y:1,w:2,h:3,kind:'picture'});try{const r=await T.placePicture(f,__b(b),'i.tif');return [r,T.effectivePpi(f)]}catch(e){return e.message}}",b(by));print('  place',nm,r)
    c=chk(pdf({'preset':'proof'}),False,'tif');print('  in pdf',c['images'])
    # G13
    rnd=random.Random(925);W="the of extraordinary frogs hauling rope through incomprehensible weather café and—then naïve, kek! a I antidisestablishmentarianism (well) “so” 3.14 photosynthesis ".split();ok=0;bad=[]
    for i in range(200):
        t=''.join(rnd.choice(W)+rnd.choice([' ']*9+['\n','  ']) for _ in range(rnd.randint(1,260)));fr=[(rnd.uniform(.4,3),rnd.uniform(.3,2.5),rnd.choice([1,2,3]),rnd.choice([1,2])) for _ in range(rnd.randint(1,4))]
        o=E('''([t,F,s,n])=>{const T=TorDesigns;%s;const I=F.map(f=>T.addFrame({page:1,x:f[2],y:f[3],w:f[0],h:f[1],kind:'text'}));for(let i=1;i<I.length;i++)T.link(I[i-1],I[i]);T.setText(I[0],t);T.setStyle(I[0],s);const d=T.dump(),sid=d.frames.find(q=>q.id==I[0]).story;return [T.lines(sid).map(l=>l.text).join(''),T.overset(sid),T.lines(sid).length]}'''%(NEW%(1,'false')),[t,fr,{'family':rnd.choice(['EB Garamond','Comic Neue','Work Sans']),'style':'Regular','size':rnd.choice([8,11,14,24]),'align':rnd.choice(['left','justify','center']),'composer':rnd.choice(['single','paragraph']),'hyphenate':rnd.random()<.6},0])
        g=o[0]+o[1];good=g==t or g.rstrip('\n')==t.rstrip('\n') and len(g)-len(t) in(0,1);ok+=good
        if not good and len(bad)<3:bad.append((i,len(t),len(g),o[2]))
    print('G13',ok,bad)
    # G19
    print('G19 booklet: grep',subprocess.run("grep -n -i booklet delivery-1/zip/src/*.js | cut -c1-170 | head -12",shell=True,capture_output=True,text=True).stdout)
    # G16
    j=img('RGB',(2063,3150),'JPEG',quality=85)
    E(NEW%(24,'true'));t0=time.time()
    E("async b=>{const T=TorDesigns,B=__b(b);for(let p=1;p<=24;p++){const f=T.addFrame({page:p,x:-.125,y:-.125,w:6.875,h:10.5,kind:'picture'});await T.placePicture(f,B.slice(0),'p'+p+'.jpg')}}",b(j));print('placed 24 in',round(time.time()-t0,1),'s; errors',err[:4])
    br.close()
