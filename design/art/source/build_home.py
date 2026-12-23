from pxkit import *
from scoopkit import seal
from PIL import Image
import pixel_art as A
sized=Mo.sized
def cut(nm,u):
    """A player without the square backdrop."""
    s=A.BUST[nm] if nm in A.BUST else EXTRA[nm]
    a=Art(24,28);a.im=s.im.copy();p=a.im.load();bg={p[0,0],p[0,27]}
    for y in range(28):
        for x in range(24):
            if p[x,y] in bg: p[x,y]=(0,0,0,0)
    return a.svg(u)
def at(x,y,h,extra='',cls=''): return f'<div aria-hidden="true" {f"class={chr(34)}{cls}{chr(34)} " if cls else ""}style="position: absolute; left: {x}px; top: {y}px; {extra}">{h}</div>'
def rect(x0,y0,x1,y1,c): return f'<path d="M{x0} {y0}h{x1-x0}v{y1-y0}h-{x1-x0}z" fill="{c}"></path>'
def svg(w,h,s): return f'<svg style="position: absolute; left: 0; top: 0" width="{w}" height="{h}" viewBox="0 0 {w} {h}" shape-rendering="crispEdges" aria-hidden="true">{s}</svg>'
def cone(cx,y0,y1,a,b,c,u=8):
    return ''.join(rect(cx-r,y,cx+r,y+u,c) for y in range(y0,y1,u) for r in [round((a+(b-a)*(y-y0)/(y1-y0))/u)*u])
def oval(cx,cy,rx,ry,c,u=8,top=0,bot=9999):
    o=''
    for y in range(cy-ry,cy+ry,u):
        t=1-((y+u/2-cy)/ry)**2
        if t>0 and top<=y<bot:
            r=round(rx*t**.5/u)*u;o+=rect(cx-r,y,cx+r,y+u,c)
    return o
def lamp(u):
    a=Art(48,15);a.r(23,0,24,4,'#5a2c1c').p([(20,5),(27,5),(39,12),(8,12)],'#a35a2a').p([(27,5),(39,12),(30,12)],'#6e3519').r(8,12,39,12,'#ffd97a').r(17,13,30,13,'#fff2c4')
    return a.svg(u)
def held(u,p):
    return '<div style="position: relative; width: %dpx; height: %dpx">'%(19*u+2*p,28*u+u)+''.join(f'<div style="position: absolute; left: {i*p}px; top: {0 if i==1 else u}px; box-shadow: {n("#f6ead0","#c9a97c")}">{cardback("lattice",u)}</div>' for i in range(3))+'</div>'
def fan(cards,x,y,u,pitch,ys):
    return ''.join(at(x+i*pitch,y+ys[i],cardstatic(c,u,4),f'box-shadow: 8px 0 0 -4px rgba(28,18,38,.35)') for i,c in enumerate(cards))
MOVE='''<style>
@keyframes breathe{0%,60%{transform:translateY(0)}61%,100%{transform:translateY(4px)}}
@keyframes steam{0%,49%{transform:translateY(0)}50%,100%{transform:translateY(-4px)}}
@keyframes glow{0%,92%{opacity:1}93%,95%{opacity:.55}96%,100%{opacity:1}}
.cat{animation:breathe 3.200s steps(1) infinite}.steam{animation:steam 1.600s steps(1) infinite}.glow{animation:glow 9s steps(1) infinite}
@media (prefers-reduced-motion:reduce){.cat,.steam,.glow{animation:none}}
</style>'''
def me(small=False):
    return f'<div style="display: flex; align-items: center; gap: 14px"><div style="flex: none; width: 48px; height: 56px; box-shadow: {n(GOLD,GOLDD)}">{bust("You",2)}</div><div><div style="font-size: 16px; line-height: 22px">You</div><div style="font-size: 14px; line-height: 20px; color: {LILAC}">Best hand 18</div></div></div>'
P2=dict(bg='#4a3560',dk='#2c2138',ink=CREAM)
SM=dict(bg='#2a1f38',dk='#1c1428',ink=CREAM,h=44,fs=16)
WALL,WARM='#17101f','#2f2042'
# ---------- A, computer
sc=svg(1280,800,rect(0,0,1280,800,WALL)+f'<g class="glow">{cone(904,96,560,96,392,WARM)}</g>'
 +rect(0,560,1280,800,FELT)+oval(904,664,424,104,'#74294a',top=584)+rect(0,552,1280,576,WOOD)+rect(0,576,1280,584,'#5a2c1c'))
home=sc
for i,(nm,x) in enumerate((('Marina',576),('Teo',824),('Bia',1072))): home+=at(x,(364,352,364)[i],cut(nm,7))
home+=svg(1280,800,rect(0,552,1280,576,WOOD)+rect(0,576,1280,584,'#5a2c1c')+rect(0,584,1280,592,'#591c35'))
for x,y in ((608,524),(856,520),(1104,524)): home+=at(x,y,held(3,24))
home+=at(760,0,lamp(6))
home+=at(100,624,f'<div class="cat">{sized(cat(),216)}</div>')+at(412,652,sized(mug(),78))+at(428,604,STEAM,cls='steam')
home+=fan(['Jd','Ks','Ac','Qh','Td'],592,636,3,124,[20,8,0,8,20])
home+=f'''<h1 style="position: absolute; left: 68px; top: 20px; margin: 0; font-size: 176px; line-height: 160px; color: {CREAM}">Scoop</h1><div role="img" aria-label="Thirteen, in Chinese" style="position: absolute; left: 464px; top: 40px">{seal(4)}</div>
<nav aria-label="Main menu" style="position: absolute; left: 76px; top: 212px; width: 372px; display: flex; flex-direction: column; gap: 20px">{link('Play with friends','PixelCreate',h=64)}{link('Join a table','PixelJoin',h=56,**P2)}{link('Play alone','PixelAlone',h=56,**P2)}
<div style="display: flex; gap: 20px">{link('How to play','PixelHowTo',**SM)}{link('Settings','PixelSettings',**SM)}</div></nav>
<div style="position: absolute; right: 28px; top: 28px">{me()}</div>'''
simple('PixelHome','Home, the back room',1280,800,home+'',titles=["Scoop"])
# ---------- A, phone
ph=svg(390,844,rect(0,0,390,844,WALL)+f'<g class="glow">{cone(196,216,392,40,184,WARM,4)}</g>'+rect(0,384,390,560,FELT)+oval(196,456,176,56,'#74294a',4,top=400))
for i,(nm,x) in enumerate((('Marina',18),('Teo',147),('Bia',276))): ph+=at(x,(272,264,272)[i],cut(nm,4))
ph+=svg(390,844,rect(0,380,390,396,WOOD)+rect(0,396,390,400,'#5a2c1c')+rect(0,556,390,572,WOOD)+rect(0,572,390,580,'#5a2c1c'))
for x,y in ((34,362),(163,360),(292,362)): ph+=at(x,y,held(2,12))
ph+=at(100,160,lamp(4))
ph+=fan(['Jd','Ks','Qh','Ac'],19,428,2,90,[8,0,0,8])
ph+=f'''<div style="position: absolute; left: 20px; top: 26px; right: 20px; display: flex; justify-content: center; align-items: center; gap: 14px"><h1 style="margin: 0; font-size: 128px; line-height: 128px; color: {CREAM}">Scoop</h1><div role="img" aria-label="Thirteen, in Chinese">{seal(3)}</div></div>
<nav aria-label="Main menu" style="position: absolute; left: 24px; right: 24px; top: 600px; display: flex; flex-direction: column; gap: 14px">{link('Play with friends','PixelCreatePhone',h=56)}<div style="display: flex; gap: 16px">{link('Join a table','PixelCodePhone',h=48,fs=16,**P2)}{link('Play alone','PixelAlonePhone',h=48,fs=16,**P2)}</div></nav>
<div style="position: absolute; left: 24px; right: 24px; bottom: 28px; display: flex; align-items: center; justify-content: space-between">{me()}<div style="display: flex; gap: 20px; font-size: 16px"><a href="PixelHowToPhone.dc.html" style="padding: 12px 0; color: {CREAM}">How to play</a><a href="PixelSettingsPhone.dc.html" style="padding: 12px 0; color: {CREAM}">Settings</a></div></div>'''
simple('PixelHomePhone','Home on a phone',390,844,ph,titles=["Scoop"])
# ---------- B, poster: a double-ended face card
def headart(rk,k,u,flip=False):
    im=A.small(rk,k,'A').im.crop((0,24,38,56)).resize((19,16),0)
    if flip: im=im.transpose(Image.Transpose.ROTATE_180)
    a=Art(19,16);a.im=im;return a.svg(u)
def corner(r,k,u,flip=False):
    a=Art(8,17);M=A.MARK[k]
    R={'K':["##..##","##.##.","####..","###...","####..","##.##.","##..##"],'Q':[".####.","##..##","##..##","##..##","##.###","##..##",".###.#"]}[r]
    a.px(M,*[(x+1,y) for y,q in enumerate(R) for x,c in enumerate(q) if c=='#']);a.px(M,*[(x,y+9) for y,q in enumerate(A.MINI[k]) for x,c in enumerate(q) if c=='#'])
    if flip: a.im=a.im.transpose(Image.Transpose.ROTATE_180)
    return a.svg(u)
CX,CW=600,616
po=svg(1280,800,rect(0,0,1280,800,FELT)+rect(CX+16,0,CX+CW+16,800,'#3a1220')+rect(CX,0,CX+CW,800,CREAM))
po+=at(CX+80,12,headart('K','h',24))+at(CX+80,404,headart('Q','s',24,True))
po+=svg(1280,800,rect(CX,388,CX+CW,412,'#e2a02e')+rect(CX,404,CX+CW,412,'#98601c'))
po+=at(CX+20,24,corner('K','h',8))+at(CX+CW-20-64,800-24-136,corner('Q','s',8,True))
row=lambda t,h:f'<a href="{h}.dc.html" style="display: flex; align-items: center; height: 60px; border-bottom: 4px solid #7d2c4a; color: {CREAM}; text-decoration: none; font-size: 24px">{t}</a>'
po+=f'''<h1 style="position: absolute; left: 60px; top: 84px; margin: 0; font-size: 172px; line-height: 160px; color: {CREAM}">Scoop</h1>
<nav aria-label="Main menu" style="position: absolute; left: 68px; top: 304px; width: 440px; display: flex; flex-direction: column">{link('Play with friends','PixelCreate',h=72,fs=24)}<div style="height: 20px"></div>{row('Join a table','PixelJoin')}{row('Play alone','PixelAlone')}{row('How to play','PixelHowTo')}{row('Settings','PixelSettings')}</nav>
<div style="position: absolute; left: 68px; bottom: 44px">{me()}</div>'''
if 0: simple('PixelHomeB','Home, poster',1280,800,po.replace(LILAC,'#e8c3cd'),titles=["Scoop"])
import pxkit
for f in ('PixelHome','PixelHomePhone'):
    for d in ('raw','project'):
        p=f'{d}/{f}.dc.html';s=ro(p).read().replace('</style>\n</helmet>',MOVE.replace('<style>','').replace('.200s','.2s').replace('.600s','.6s'),1) if False else ro(p).read()
        i=s.index('</helmet>');s=s[:i]+MOVE+'\n'+s[i:];ro(p,'w').write(s)
