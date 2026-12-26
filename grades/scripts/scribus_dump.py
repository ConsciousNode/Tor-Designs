import scribus,json,sys,os
src,dst=os.environ['SRC'],os.environ['DST']
r={'pages':[],'frames':[]}
try:
    ok=scribus.openDoc(src)
    scribus.setUnit(0)
    for p in range(1,scribus.pageCount()+1):
        scribus.gotoPage(p);r['pages'].append([v/72 for v in scribus.getPageNSize(p)])
        for n,t,_ in scribus.getPageItems():
            x,y=scribus.getPosition(n);w,h=scribus.getSize(n)
            f={'name':n,'type':t,'page':p,'x':x/72,'y':y/72,'w':w/72,'h':h/72}
            if t==4: f['text']=scribus.getAllText(n)[:80]
            r['frames'].append(f)
except Exception as e: r['error']=repr(e)
json.dump(r,open(dst,'w'),indent=1)
