from playwright.sync_api import sync_playwright
H='/home/claude/tor/delivery-1/zip/tor-designs.html'
with sync_playwright() as p:
    br=p.chromium.launch();cx=br.new_context(viewport={'width':1440,'height':860});pg=cx.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)))
    pg.goto('file://'+H);pg.evaluate('TorDesigns.ready');m=pg.mouse;k=pg.keyboard
    D=lambda:pg.evaluate('TorDesigns.dump().frames')
    def drag(a,b,s=8):
        m.move(*a);m.down()
        for i in range(1,s+1):m.move(a[0]+(b[0]-a[0])*i/s,a[1]+(b[1]-a[1])*i/s)
        m.up()
    for key,name in [('p','Pen'),('n','Pencil'),('r','Rotate'),('s','Scale'),('e','Free Transform'),('i','Eyedropper'),('g','Gradient'),('a','Direct Selection'),('y','Polygon'),('\\','Line'),('l','Ellipse'),('f','Rect Frame'),('m','Rectangle'),('c','Scissors'),('k','Panel grid'),('b','Balloon'),('t','Type')]:
        pg.evaluate("TorDesigns.newDoc({w:6.625,h:10.25,pages:1,facing:false,bleed:.125,margins:{top:.25,bottom:.25,inside:.25,outside:.25}})")
        pg.evaluate("TorDesigns.addFrame({page:1,x:1,y:1,w:3,h:3,kind:'rect'})");pg.keyboard.press('v');m.click(560,250);b=D()
        k.press(key);drag((500,240),(620,330));a=D();ch=[(q['kind'],q['x'],q['y'],q['w'],q['h']) for q in a if q not in b]
        print(f'{name:18}',len(b),'->',len(a),ch[:2])
    print(err);br.close()
