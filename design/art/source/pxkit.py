# shared kit for the menu screens. Importing it changes no files.
import sys,types,re,os,io
ro=open
def load(name,path):
    m=types.ModuleType(name);m.__file__=path;sys.modules[name]=m
    def op(p,mode='r',*a,**k): return io.StringIO() if 'w' in mode else ro(p,mode,*a,**k)
    m.__dict__['open']=op;exec(compile(ro(path).read(),path,'exec'),m.__dict__);return m
K=load('build_pixel','build_pixel.py');Mo=load('build_pixel_moments','build_pixel_moments.py')
import pixfont
from pixel_art import Art
n,btn,portrait,card,cardstatic,cardback,plaque,crown,word,stack,shape,rr,ell,path,pathpx=K.n,K.btn,K.portrait,K.card,K.cardstatic,K.cardback,K.plaque,K.crown,Mo.word,K.stack,K.shape,K.rr,K.ell,K.path,K.pathpx
cat,mug,pendant,SHELFW,STEAM=Mo.cat,Mo.mug,Mo.pendant,Mo.SHELFW,Mo.STEAM
GOLD,GOLDD,INK,LIT,CORAL,CREAM,FELT,WOOD,NIGHT,PANEL,LILAC='#f2b63c','#a8661f','#1c1226','#ffd070','#ff9a7a','#f6ead0','#64203a','#a35a2a','#17101f','#2a1f38','#cdb9d8'
def simple(name,title,w,h,body,cls='class Component extends DCLogic {\n  renderVals() { return {}; }\n}',titles=(),interactive=True):
    """Write raw/ and project/ <name>.dc.html. body goes in a fixed w x h root. titles = exact strings set in the blackletter font."""
    T=ro('raw/PixelTable.dc.html').read();a=T.index('<div style="position: relative; width: 1280px')
    head=T[:a].replace('<title>Pixel table</title>',f'<title>{title}</title>')
    root=T[a:T.index('\n',a)].replace('width: 1280px; height: 800px',f'width: {w}px; height: {h}px')
    s=head+root+'\n'+body+f'\n</div>\n</x-dc>\n<script type="text/x-dc" data-dc-script data-props=\'{{"$preview":{{"width":{w},"height":{h}}}}}\'>\n{cls}\n</script>\n</body>\n</html>\n'
    old=set(pixfont.NAMES);pixfont.NAMES|=set(titles)
    ro(f'raw/{name}.dc.html','w').write(s);ro(f'project/{name}.dc.html','w').write(pixfont.conv(s,'A'))
    pixfont.NAMES.clear();pixfont.NAMES|=old
def panel(rim='#5b4478',dk='#3a2c4a',bg=PANEL): return f'background: {bg}; box-shadow: {n(rim,dk)}'
def link(txt,href,bg=GOLD,dk=GOLDD,ink=INK,h=52,w='100%',fs=20): return f'<a href="{href}.dc.html" style="display: flex; align-items: center; justify-content: center; box-sizing: border-box; width: {w}; height: {h}px; padding: 0 20px; background: {bg}; box-shadow: {n(bg,dk)}; color: {ink}; text-decoration: none; font-size: {fs}px">{txt}</a>'
def button(txt,click='',bg='#3a2c4a',dk='#241a30',ink=CREAM,h=44,w='auto',fs=16): return f'<button {f"onClick={chr(34)}{{{{ {click} }}}}{chr(34)}" if click else ""} style="height: {h}px; width: {w}; padding: 0 16px; border: 0; border-radius: 0; background: {bg}; box-shadow: {n(bg,dk)}; color: {ink}; font-size: {fs}px; font-weight: 400">{txt}</button>'
# four more players, 24 x 28 like the others
def extra(nm):
    a=Art(24,28)
    def base(bg,bg2,S,D,top,top2):
        a.r(0,0,23,27,bg).r(0,18,23,27,bg2).r(3,23,20,27,top).r(5,22,18,22,top).r(1,25,22,27,top).r(17,23,22,27,top2)
        a.r(10,19,14,23,S).r(10,19,14,20,D).r(6,7,17,17,S).r(7,18,16,18,S).r(16,8,17,17,D)
    def eyes(b,y=12):
        a.r(8,y-2,10,y-2,b).r(13,y-2,15,y-2,b).px('#fff6e4',(8,y),(10,y),(13,y),(15,y)).px('#1c1226',(9,y),(14,y),(9,y+1),(14,y+1))
    if nm=='Nina':
        base('#3f6a52','#335643','#8a5434','#623720','#f2b63c','#b87c1c');H='#1f1420'
        for x0,y0,x1,y1 in ((3,3,20,8),(5,1,18,3),(2,5,5,16),(18,5,21,16),(7,0,16,2)): a.r(x0,y0,x1,y1,H)
        a.r(6,8,17,8,H).px('#46303f',(6,3),(9,2),(13,2),(4,8),(16,4)).r(16,9,17,17,'#623720')
        eyes(H);a.px('#623720',(12,14),(12,15)).r(10,17,14,17,'#c9503f').r(11,16,13,16,'#fff6e4').px('#ffd070',(5,16),(5,17),(18,16),(18,17))
    elif nm=='Rafa':
        base('#36547a','#2b4464','#edbd90','#c08a5e','#e6e0d4','#aaa294');H,HL='#c98a34','#e8b45c'
        a.r(5,3,18,6,H).r(7,2,17,2,H).r(5,7,6,10,H).r(17,7,18,10,H).r(12,1,17,2,H).r(8,3,13,3,HL).r(12,7,16,7,H)
        eyes('#8a5a1c');a.px('#c08a5e',(12,13),(12,14)).r(8,15,15,16,H).r(7,16,8,17,H).r(15,16,16,17,H).r(11,18,13,18,'#a8503f').r(9,23,15,24,'#c8405a')
    elif nm=='Dona':
        base('#7a3a58','#642e48','#f0c8a4','#c8926c','#4f8fae','#356a86');H,HL='#d8d2dc','#a8a0b4'
        a.r(9,0,15,3,H).r(5,4,18,7,H).r(6,3,17,3,H).r(4,7,6,13,H).r(17,7,19,13,H).r(14,1,15,3,HL).r(17,8,19,13,HL).r(7,8,9,8,H).r(14,8,16,8,H)
        for x in (7,13): a.r(x,11,x+4,11,'#e2a02e').r(x,14,x+4,14,'#e2a02e').px('#e2a02e',(x,12),(x,13),(x+4,12),(x+4,13)).r(x+1,12,x+3,13,'#fff6e4').px('#1c1226',(x+2,12),(x+2,13))
        a.px('#c8926c',(12,15)).r(10,17,14,17,'#c04a5c').px('#c04a5c',(9,16),(15,16)).px('#fff6e4',(8,22),(10,23),(12,24),(14,23),(16,22))
    else:
        base('#5c5a2c','#4a4822','#e2ae80','#b47c50','#c8405a','#8f2a40');H,HL='#1c1622','#40364c'
        a.r(5,3,18,7,H).r(6,2,17,2,H).r(5,7,7,10,H).r(16,7,18,10,H).r(8,8,9,8,H).r(12,8,13,8,H).r(7,3,12,3,HL)
        a.r(3,1,20,2,'#3a9a94').r(3,2,4,9,'#3a9a94').r(19,2,20,9,'#3a9a94').r(2,9,5,14,'#54b8ae').r(18,9,21,14,'#2a746f')
        eyes(H);a.px('#b47c50',(12,14),(12,15)).r(10,17,13,17,'#8f3a34').px('#8f3a34',(14,16))
    return a
EXTRA={k:extra(k) for k in ('Nina','Rafa','Dona','Kenji')}
FACES=['You','Bia','Marina','Teo','Nina','Rafa','Dona','Kenji']
def bust(nm,u=3,style=''): return EXTRA[nm].svg(u,style) if nm in EXTRA else portrait(nm,u,style)
