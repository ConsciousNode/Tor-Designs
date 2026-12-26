"""Independent IDML reader (stdlib only). Prints pages, frames (in inches from their page's top-left), stories."""
import zipfile,sys,json
import xml.etree.ElementTree as E
def M(s):
    a=[float(x) for x in (s or '1 0 0 1 0 0').split()];return a
def mul(p,c): # apply c first, then p
    a,b,cc,d,e,f=c;A,B,C,D,G,H=p
    return [A*a+C*b,B*a+D*b,A*cc+C*d,B*cc+D*d,A*e+C*f+G,B*e+D*f+H]
def ap(m,x,y): return m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]
KINDS={'TextFrame','Rectangle','Oval','Polygon','GraphicLine'}
def read(path):
    z=zipfile.ZipFile(path);d=E.fromstring(z.read('designmap.xml'))
    srcs=lambda t:[e.get('src') for e in d if e.tag.split('}')[-1]==t]
    out={'pages':[],'frames':[],'stories':{}}
    for s in srcs('Spread'):
        sp=[e for e in E.fromstring(z.read(s)) if e.tag=='Spread'][0];pg=[]
        for p in sp.findall('Page'):
            t,l,b,r=map(float,p.get('GeometricBounds').split());m=M(p.get('ItemTransform'))
            x0,y0=ap(m,l,t);x1,y1=ap(m,r,b);pg.append((p.get('Name'),x0,y0,x1,y1))
            out['pages'].append({'name':p.get('Name'),'w':round((x1-x0)/72,4),'h':round((y1-y0)/72,4)})
        def walk(n,m):
            for e in n:
                if e.tag=='Group': walk(e,mul(m,M(e.get('ItemTransform'))))
                elif e.tag in KINDS:
                    mm=mul(m,M(e.get('ItemTransform')));P=[]
                    for q in e.findall('./Properties/PathGeometry//PathPointType'):
                        P.append(ap(mm,*map(float,q.get('Anchor').split())))
                    if not P: continue
                    xs=[q[0] for q in P];ys=[q[1] for q in P];cx=(min(xs)+max(xs))/2;cy=(min(ys)+max(ys))/2
                    pick=[p for p in pg if p[1]<=cx<=p[3] and p[2]<=cy<=p[4]]
                    p=(pick or [min(pg,key=lambda p:abs((p[1]+p[3])/2-cx))])[0]
                    out['frames'].append({'id':e.get('Self'),'kind':e.tag,'page':p[0],'x':round((min(xs)-p[1])/72,4),'y':round((min(ys)-p[2])/72,4),'w':round((max(xs)-min(xs))/72,4),'h':round((max(ys)-min(ys))/72,4),'story':e.get('ParentStory'),'image':e.find('Image') is not None})
        walk(sp,[1,0,0,1,0,0])
    for s in srcs('Story'):
        st=[e for e in E.fromstring(z.read(s)) if e.tag=='Story'][0];t=[]
        for e in st.iter():
            if e.tag=='Content': t.append(e.text or '')
            elif e.tag=='Br': t.append('\n')
        out['stories'][st.get('Self')]=''.join(t)
    return out
if __name__=='__main__': print(json.dumps(read(sys.argv[1]),ensure_ascii=False,indent=1))
