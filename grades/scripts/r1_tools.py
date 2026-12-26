"""R1: every tool, real mouse and keys, on the same start page; report what changed in the document model."""
import os,json
from playwright.sync_api import sync_playwright
H=os.environ['APP']
S="""()=>{const d=TorDesigns._app.doc;const o={};for(const f of d.frames){const g=JSON.parse(JSON.stringify(f));o[f.id]=g}return {frames:o,sw:d.swatches.length,sel:TorDesigns._app.state.selectedIds,zoom:TorDesigns._app.state.zoom,pan:[TorDesigns._app.state.panX,TorDesigns._app.state.panY]}}"""
def diff(a,b):
    out=[]
    for i in b['frames']:
        if i not in a['frames']:
            f=b['frames'][i];pts=f.get('points') or f.get('path') or f.get('pathPoints');out.append('NEW '+f['kind']+'/'+str(f.get('subKind'))+f" x{f['x']:.0f} y{f['y']:.0f} w{f['w']:.0f} h{f['h']:.0f} pts:"+str(len(json.dumps(pts)) if pts else 0))
        else:
            for k in b['frames'][i]:
                x,y=a['frames'][i].get(k),b['frames'][i][k]
                if x!=y:out.append(f"{i}.{k}: {json.dumps(x)[:60]} -> {json.dumps(y)[:110]}")
    out+=['GONE '+i for i in a['frames'] if i not in b['frames']]
    for k in('zoom','pan'):
        if a[k]!=b[k]:out.append(f'{k} {a[k]}->{b[k]}')
    return out
with sync_playwright() as p:
    br=p.chromium.launch();pg=br.new_page(viewport={'width':1440,'height':860});err=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.goto('file://'+H);pg.evaluate('TorDesigns.ready');m=pg.mouse;k=pg.keyboard
    def drag(a,b,s=10):
        m.move(*a);m.down()
        for i in range(1,s+1):m.move(a[0]+(b[0]-a[0])*i/s,a[1]+(b[1]-a[1])*i/s)
        m.up()
    def pos(x,y):  # inches on page 1 -> screen
        r=pg.evaluate("([x,y])=>{const A=TorDesigns._app,pl=A.renderer.spreadLayout[0],c=A.els.canvas.getBoundingClientRect();return [c.left+(pl.x+x*72)*A.state.zoom+A.state.panX,c.top+(pl.y+y*72)*A.state.zoom+A.state.panY]}",[x,y]);return r
    def start(sel=True):
        pg.evaluate("TorDesigns.newDoc({w:6.625,h:10.25,pages:1,facing:false,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}})")
        pg.evaluate("()=>{const T=TorDesigns;T.addSwatch({name:'Q',space:'CMYK',values:[12,34,56,7]});window.A=T.addFrame({page:1,x:1,y:1,w:3,h:2,kind:'rect'});T.fill(A,'Q');window.B=T.addFrame({page:1,x:1,y:5,w:2,h:2,kind:'oval'})}");pg.wait_for_timeout(80)
        k.press('Escape');k.press('v')
        if sel:m.click(*pos(1.5,1.5))
    def go(key,name,act,sel=True):
        start(sel);a=pg.evaluate(S);k.press(key);act();pg.wait_for_timeout(120);b=pg.evaluate(S);print(f'{name}:');[print('    ',l[:260]) for l in diff(a,b)[:7]]
    D=lambda a,b:(lambda:drag(pos(*a),pos(*b)))
    go('a','Direct (drag corner)',D((4,3),(4.6,3.7)))
    def pen():
        for q in((1,8),(2,7.5)):m.click(*pos(*q))
        drag(pos(3,8),pos(3.5,8.6));m.click(*pos(2,9));k.press('Enter')
    go('p','Pen',pen,False)
    def pencil():
        import math
        a=pos(1,8);m.move(*a);m.down()
        for i in range(40):m.move(*pos(1+i*.08,8+.4*math.sin(i/5)))
        m.up()
    go('n','Pencil',pencil,False)
    go('r','Rotate',D((3.8,1.5),(3.2,3.6)));go('s','Scale',D((4,3),(4.8,3.6)));go('e','Free transform',D((4,3),(4.8,3.6)))
    go('i','Eyedropper (oval sel, click rect)',lambda:(k.press('v'),m.click(*pos(2,6)),k.press('i'),m.click(*pos(2,2))),False)
    go('g','Gradient',D((1.2,1.5),(3.8,1.5)));go('c','Scissors',lambda:drag(pos(2,.8),pos(3,3.2)));go('c','Scissors (horizontal-ish)',lambda:drag(pos(.8,1.6),pos(4.2,2.4)))
    go('h','Hand',D((5,8),(5.5,8.5)),False);go('z','Zoom',lambda:m.click(*pos(3,3)),False)
    go('y','Polygon',D((1,8),(3,9)),False);go('\\','Line',D((1,8),(3,9)),False);go('l','Ellipse',D((1,8),(3,9)),False);go('f','Frame',D((1,8),(3,9)),False);go('m','Rect',D((1,8),(3,9)),False)
    go('t','Type',lambda:(drag(pos(1,8),pos(3,9)),k.type('hi')),False);go('b','Balloon',D((1,8),(3,9)),False);go('k','Panel grid',D((1,8),(3,9)),False);go('v','Select drag',D((1.5,1.5),(2.5,2)),True)
    print('errors',err);br.close()
