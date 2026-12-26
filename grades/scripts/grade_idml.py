"""grade_idml.py expected.json got.json [--tol .01]  Compare two dumps by content and position; ids may differ."""
import json,sys
def grade(e,g,tol=.01):
    P=sum(1 for a,b in zip(e['pages'],g['pages']) if a['name']==b['name'] and abs(a['w']-b['w'])<=tol and abs(a['h']-b['h'])<=tol) if len(e['pages'])==len(g['pages']) else 0
    L=list(g['frames']);F=0
    for a in e['frames']:
        for b in L:
            if a['kind']==b['kind'] and a['page']==b['page'] and all(abs(a[k]-b[k])<=tol for k in 'xywh'):L.remove(b);F+=1;break
    T=list(g['stories'].values());S=0
    for a in e['stories'].values():
        if a in T:T.remove(a);S+=1
    return {'pages':[P,len(e['pages'])],'frames':[F,len(e['frames'])],'extra_frames':len(L),'stories':[S,len(e['stories'])]}
if __name__=='__main__':print(json.dumps(grade(*[json.load(open(f)) for f in sys.argv[1:3]])))
