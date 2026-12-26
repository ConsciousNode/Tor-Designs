"""check_pdf.py file.pdf [--press]  Independent PDF checks (pikepdf). Prints JSON; exit 1 if a press check fails."""
import sys,json,pikepdf
from pikepdf import Name
p=pikepdf.open(sys.argv[1]);press='--press' in sys.argv;r={'pages':[],'unembedded':[],'rgb':[],'transparency':[],'images':[]}
seen=set()
def cs(o):
    if o is None:return None
    if isinstance(o,pikepdf.Name):return str(o)
    if isinstance(o,pikepdf.Array):
        b=str(o[0]);
        if b in('/Indexed',):return cs(o[1])
        if b=='/ICCBased':return {1:'/DeviceGray',3:'/ICC-RGB',4:'/ICC-CMYK'}[int(o[1].N)]
        if b in('/Separation','/DeviceN'):return b+'>'+str(cs(o[2]))
        return b
def isrgb(c):return bool(c) and('RGB' in c or c=='/Lab')
def res(R,where,stream):
    if R is None:R=pikepdf.Dictionary()
    for k,f in (R.get('/Font') or {}).items():
        d=f.DescendantFonts[0] if '/DescendantFonts' in f else f
        fd=d.get('/FontDescriptor')
        if str(f.get('/Subtype'))!='/Type3' and not(fd is not None and any(x in fd for x in('/FontFile','/FontFile2','/FontFile3'))):r['unembedded'].append(str(f.get('/BaseFont')))
    for k,c in (R.get('/ColorSpace') or {}).items():
        if isrgb(cs(c)):r['rgb'].append(f'{where} colorspace {k}')
    for k,g in (R.get('/ExtGState') or {}).items():
        if ('/ca' in g and float(g.ca)<1) or ('/CA' in g and float(g.CA)<1) or ('/BM' in g and str(g.BM) not in('/Normal','/Compatible')) or ('/SMask' in g and str(g.SMask)!='/None'):r['transparency'].append(f'{where} {k}')
    for ops in pikepdf.parse_content_stream(stream):
        o=str(ops.operator)
        if o in('rg','RG') or(o in('cs','CS') and str(ops.operands[0])=='/DeviceRGB'):r['rgb'].append(f'{where} operator {o}');break
    for k,x in (R.get('/XObject') or {}).items():
        i=x.objgen
        if i in seen:continue
        seen.add(i);t=str(x.get('/Subtype'))
        if t=='/Image':
            c=cs(x.get('/ColorSpace'));r['images'].append({'w':int(x.Width),'h':int(x.Height),'bpc':int(x.get('/BitsPerComponent',1)),'cs':c,'mask':bool(x.get('/ImageMask',False))})
            if isrgb(c):r['rgb'].append(f'{where} image {k}')
            if '/SMask' in x:r['transparency'].append(f'{where} image {k} SMask')
        elif t=='/Form':
            if '/Group' in x and str(x.Group.get('/S'))=='/Transparency':r['transparency'].append(f'{where} form {k} group')
            res(x.get('/Resources'),where,x)
for n,pg in enumerate(p.pages,1):
    b=lambda k:[round(float(v)/72,4) for v in pg.obj[k]] if k in pg.obj else None
    r['pages'].append({'media':b('/MediaBox') or [round(float(v)/72,4) for v in pg.mediabox],'trim':b('/TrimBox'),'bleed':b('/BleedBox')})
    res(pg.obj.get('/Resources') or pg.resources,f'p{n}',pg)
oi=p.Root.get('/OutputIntents');r['version']=p.pdf_version;r['outputintent']=[str(o.get('/OutputConditionIdentifier')) for o in oi] if oi else []
r['encrypted']=p.is_encrypted;r['info']={str(k):str(v) for k,v in p.docinfo.items()}
f=[]
if press:
    for q in r['pages']:
        if not q['trim'] or not q['bleed']:f.append('missing TrimBox/BleedBox')
    if r['unembedded']:f.append('font not embedded')
    if r['rgb']:f.append('RGB present')
    if r['transparency']:f.append('live transparency')
    if not oi:f.append('no OutputIntent')
    if r['encrypted']:f.append('encrypted')
r['press_failures']=f;print(json.dumps(r,indent=1));sys.exit(1 if f else 0)
