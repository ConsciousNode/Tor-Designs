import json,glob,os,sys,subprocess,base64
from playwright.sync_api import sync_playwright
sys.path.insert(0,'/home/claude/tor/grader')
from grade_idml import grade;import idml_oracle as O
H=os.environ.get('APP','/home/claude/tor/delivery-1/zip/tor-designs.html')
b=lambda f:base64.b64encode(open(f,'rb').read()).decode()
JS='''window.__b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;window.__e=u=>{let s='';u=new Uint8Array(u);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)}'''
with sync_playwright() as p:
    br=p.chromium.launch();pg=br.new_page();err=[];net=[]
    pg.on('pageerror',lambda e:err.append(str(e)));pg.on('console',lambda m:m.type=='error' and err.append(m.text));pg.on('request',lambda r:r.url.startswith('http') and net.append(r.url))
    pg.goto('file://'+H);pg.evaluate(JS);pg.evaluate('TorDesigns.ready')
    for d in('send/idml','held'):
        T={};rt={}
        for f in sorted(glob.glob(f'/home/claude/tor/{d}/*.idml')):
            e=json.load(open(f[:-5]+'.expected.json'))
            w=pg.evaluate('b=>TorDesigns.openIDML(__b(b))',b(f));g=pg.evaluate('TorDesigns.dump()');r=grade(e,g)
            out=f'/tmp/rt_{os.path.basename(f)}';open(out,'wb').write(base64.b64decode(pg.evaluate('TorDesigns.saveIDML().then(__e)')))
            r2=grade(e,O.read(out));sc=subprocess.run(['/home/claude/tor/grader/scribus_open.sh',out,'/tmp/sc.json'],capture_output=True).returncode
            S=json.load(open('/tmp/sc.json')) if sc==0 else {}
            print(os.path.basename(f),'IN',r,'RT',r2,'SCRIBUS',sc,S.get('error'),len(S.get('pages',[])),'of',len(e['pages']),'items',len(S.get('frames',[])),'warn',len(w['warnings']))
            if r['frames'][0]<r['frames'][1]:
                for a in e['frames']:
                    if not any(a['kind']==x['kind'] and all(abs(a[k]-x[k])<=.01 for k in 'xywh') for x in g['frames']):print('   miss',a)
            for a in e['stories'].values():
                if a not in g['stories'].values():print('   story',repr(a[:90]))
    print('errors',err[:5],'net',net[:3]);br.close()
