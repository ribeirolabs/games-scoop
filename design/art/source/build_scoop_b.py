# "Scoop!" moment, direction B: seen from above, your arm rakes the cards and points in.
from pxkit import *
from scoopkit import shock
import math
def rect(x0,y0,x1,y1,c): return f'<path d="M{x0} {y0}h{x1-x0}v{y1-y0}h-{x1-x0}z" fill="{c}"></path>'
def svg(w,h,s): return f'<svg style="position: absolute; left: 0; top: 0" width="{w}" height="{h}" viewBox="0 0 {w} {h}" shape-rendering="crispEdges" aria-hidden="true">{s}</svg>'
def at(x,y,h,extra='',cls=''): return f'<div aria-hidden="true" {f"class={chr(34)}{cls}{chr(34)} " if cls else ""}style="position: absolute; left: {x}px; top: {y}px; {extra}">{h}</div>'
SWEPT,SW2='#7d2c4a','#8d3756'
def bez(a,b,c,t): return tuple((1-t)**2*a[i]+2*t*(1-t)*b[i]+t*t*c[i] for i in (0,1))
def disc(a,x,y,r,c):
    for j in range(int(y-r)-1,int(y+r)+2):
        for i in range(int(x-r)-1,int(x+r)+2):
            if (i-x)**2+(j-y)**2<=r*r: a.px(c,(i,j))
def stroke(a,p,q,s,r0,r1,c,dx=0,dy=0):
    for k in range(81):
        t=k/80;x,y=bez(p,q,s,t);disc(a,x+dx,y+dy,r0+(r1-r0)*t,c)
S,SD,SL='#d99a68','#a86a42','#edb685'
def arm(L=330):
    a=Art(L,190);J,JD,JL='#2a2036','#1c1428','#443660'
    # cast shadow, then sleeve
    d=lambda x:46+(x-104)*38/110
    a.p([(100,d(100)-10),(L,d(L)-22),(L,d(L)+27),(100,d(100)+21)],'#4a152b')
    # hand
    kn=[((80,33),(50,24),(37,54)),((78,40),(55,34),(44,62)),((79,47),(62,45),(53,68)),((82,53),(69,53),(63,70))]
    for p,q,s in kn: stroke(a,p,q,s,6.4,4.8,'#4a152b',0,5)
    disc(a,88,46,15,'#4a152b')
    for p,q,s in kn[::-1]:
        stroke(a,p,q,s,6.6,5.1,SD);stroke(a,p,q,s,5.6,4.1,S)
        x,y=s;a.r(round(x)-2,round(y)-1,round(x)+1,round(y)+2,'#f1c49a')
    a.p([(112,32),(112,64),(92,60),(80,56),(77,34),(90,30)],S)
    disc(a,87,45,13.5,S)
    stroke(a,(96,56),(88,68),(77,72),6.2,4.6,SD);stroke(a,(96,55),(88,67),(77,71),5.2,3.7,S);a.r(74,70,76,72,'#f1c49a')
    for x,y in ((76,34),(74,41),(76,48),(80,54)): a.r(x,y,x+2,y,SD)
    a.r(84,33,98,34,SL)
    a.p([(103,29),(L,d(L)-24),(L,d(L)+22),(103,64)],J)
    a.p([(103,56),(L,d(L)+12),(L,d(L)+22),(103,64)],JD)
    a.p([(103,31),(L,d(L)-21),(L,d(L)-18),(103,34)],JL)
    a.p([(99,30),(105,30),(105,65),(99,63)],GOLD);a.p([(99,57),(105,58),(105,65),(99,63)],GOLDD)
    for x0,y0,x1,y1 in ((122,42,134,52),(150,54,166,62),(196,66,208,78)): a.l(x0,y0,x1,y1,JD)
    return a
ARM=arm();FL=Art(330,190);FL.im=ARM.im.transpose(0)
def coin(u):
    a=Art(12,13);a.r(3,1,8,12,GOLDD).r(1,3,10,10,GOLDD).r(2,2,9,11,GOLDD).r(3,0,8,11,GOLD).r(1,2,10,9,GOLD).r(2,1,9,10,GOLD).r(0,4,0,8,GOLDD).r(11,4,11,8,GOLDD).r(0,4,0,7,GOLD).r(11,4,11,7,GOLD)
    a.r(4,2,7,2,LIT).r(3,3,3,3,LIT).r(2,4,2,7,LIT).r(5,4,6,8,GOLDD).r(4,5,4,5,GOLDD).r(4,8,7,8,GOLDD)
    return a.svg(u)
def back(u,rot=False): return f'<div style="{"transform: rotate(90deg); " if rot else ""}box-shadow: {n("#f6ead0","#c9a97c")}">{cardback("lattice",u)}</div>'
def pile(backs,faces,coins,bu,fu,cu):
    return ''.join(at(x,y,back(bu,r)) for x,y,r in backs)+''.join(at(x,y,cardstatic(c,fu,3)) for c,x,y in faces)+''.join(at(x,y,coin(cu)) for x,y in coins)
def trail(pts,step=8,lines=()):
    """a swept band between two horizontal edges: (x0,x1,y) top and bottom, stepped"""
    (a0,a1,ya),(b0,b1,yb)=pts;o=''
    for y in range(ya,yb,step):
        t=(y-ya)/(yb-ya);q=lambda v:round(v/step)*step
        l,r=q(a0+(b0-a0)*t),q(a1+(b1-a1)*t);o+=rect(l,y,r,y+step,SWEPT)
        for f in lines: x=q(l+(r-l)*f);o+=rect(x,y,x+step,y+step,SW2)
    return o
def seat(nm,sub,w=236,u=3): return f'<div style="box-sizing: border-box; width: {w}px; padding: 8px; background: {PANEL}; box-shadow: {n("#8a6aa6","#4c3764")}; display: flex; align-items: center; gap: 14px"><div style="flex: none">{shock(nm,u)}</div><div><div style="font-size: 20px; line-height: 26px">{nm}</div><div style="font-size: 16px; line-height: 22px; color: {CORAL}; white-space: nowrap">{sub}</div></div></div>'
def title(x,y,w,fs): return f'<h1 class="say" style="position: absolute; left: {x}px; top: {y}px; width: {w}px; margin: 0; text-align: center; font-size: {fs}px; line-height: {fs}px; font-weight: 400; color: {CREAM}; text-shadow: 0 8px 0 #4a152b; white-space: nowrap">Scoop!</h1>'
def won(big,a,b,fs=104): return f'<div style="display: flex; align-items: center; gap: 24px"><div style="font-size: {fs}px; line-height: {fs}px; color: {LIT}">{big}</div><div style="font-size: 20px; line-height: 28px"><div>{a}</div><div style="color: #e6c6cc">{b}</div></div></div>'
STY='''<style>
@keyframes rake{0%{transform:translateY(-320px)}100%{transform:translateY(0)}}
@keyframes wipe{0%{clip-path:inset(-20px -40px 120% -40px)}100%{clip-path:inset(-20px -40px -20px -40px)}}
@keyframes land{0%,99%{opacity:0}100%{opacity:1}}
.rake{animation:rake .5s steps(8) .15s backwards}.say,.swept{animation:wipe .5s steps(8) .15s backwards}.after{animation:land .7s steps(1) backwards}
@media (prefers-reduced-motion:reduce){.rake,.say,.swept,.after{animation:none}}
</style>'''
def out(name,t,w,h,body):
    simple(name,t,w,h,f'<div style="position: absolute; inset: 0; overflow: hidden; background: {FELT}">{body}</div>',titles=('Scoop!',))
    for d in ('raw','project'):
        p=f'{d}/{name}.dc.html';s=ro(p).read();i=s.index('</helmet>');ro(p,'w').write(s[:i]+STY+'\n'+s[i:])
MAR=['9h','9c','6s','4d','2c']
# ---- one player, computer
b=f'<div class="swept" style="position: absolute; inset: 0">{svg(1280,800,trail(((440,840,64),(264,952,560)),8,(.12,.3,.52,.71,.9)))}</div>'
b+=title(170,104,940,272)
b+=f'<div style="position: absolute; left: 522px; top: 20px">{seat("Marina","Lost all three")}</div>'
backs=[(396,496,0),(470,512,1),(556,488,0),(640,516,1),(724,492,0),(808,500,0),(436,528,1),(764,532,1)]
faces=[(c,384+i*88,y) for i,(c,y) in enumerate(zip(MAR+['Jc'],(560,576,584,580,588,568)))]
coins=[(420,704),(500,716),(580,708),(660,718),(740,712),(820,704)]
b+=f'<div class="rake" style="position: absolute; inset: 0">{pile(backs,faces,coins,3,2,4)}{at(396,288,ARM.svg(4))}</div>'
b+=f'<div class="after" style="position: absolute; left: 40px; bottom: 40px">{won("+6","3 rows","3 for the scoop")}</div><div style="position: absolute; right: 32px; bottom: 32px; width: 240px">{link("Next round","PixelTable",h=56)}</div>'
out('PixelScoopB','Scoop, raked in',1280,800,b)
# ---- the whole table
b=f'<div class="swept" style="position: absolute; inset: 0">{svg(1280,800,trail(((88,328,64),(400,600,600)),8,(.2,.55,.85))+trail(((952,1192,64),(680,880,600)),8,(.15,.45,.8))+trail(((520,760,64),(480,800,600)),8,(.12,.5,.88)))}</div>'
b+=title(60,104,1180,304)
for nm,x in (('Bia',90),('Marina',522),('Teo',954)): b+=f'<div style="position: absolute; left: {x}px; top: 20px">{seat(nm,"Lost all three")}</div>'
backs=[(332+i*66,y,r) for i,(y,r) in enumerate(((520,0),(496,1),(516,0),(488,0),(512,1),(492,0),(516,0),(500,1),(520,0)))]
faces=[(c,336+i*88,y) for i,(c,y) in enumerate(zip(('Kh','9c','Jd','4s','Th','6d','Qc'),(556,568,560,572,558,570,556)))]
coins=[(392+i*56,y) for i,y in enumerate((686,694,684,696,690,698,686,694,686))]+[(420+i*50,y) for i,y in enumerate((728,736,726,738,730,740,728,736,728))]
b+=f'<div class="rake" style="position: absolute; inset: 0">{pile(backs,faces,coins,3,2,4)}{at(524,288,ARM.svg(4))}{at(1280-524-330*4,288,FL.svg(4))}</div>'
b+=f'<div class="after" style="position: absolute; left: 40px; bottom: 36px">{won("+18","Home run","All three players")}</div><div style="position: absolute; right: 32px; bottom: 32px; width: 240px">{link("Next round","PixelTable",h=56)}</div>'
out('PixelScoopTableB','Scoop, the whole table raked in',1280,800,b)
# ---- one player, phone
b=f'<div class="swept" style="position: absolute; inset: 0">{svg(390,844,trail(((96,296,120),(28,336,480)),4,(.12,.32,.55,.75,.92)))}</div>'
b+=title(0,176,390,152)
b+=f'<div style="position: absolute; left: 77px; top: 60px">{seat("Marina","Lost all three")}</div>'
backs=[(44,424,0),(96,436,1),(148,424,0),(204,440,1),(252,430,0),(300,438,0)]
faces=[(c,29+i*86,y) for i,(c,y) in enumerate(zip(MAR,(458,470,474,462)))]
coins=[(48,584),(100,588),(152,583),(204,588),(256,584),(308,587)]
b+=f'<div class="rake" style="position: absolute; inset: 0">{pile(backs,faces,coins,2,2,3)}{at(56,322,ARM.svg(2))}</div>'
b+=svg(390,844,rect(0,628,390,640,WOOD)+rect(0,640,390,646,'#5a2c1c')+rect(0,646,390,844,NIGHT))
b+=f'<div class="after" style="position: absolute; left: 24px; top: 664px">{won("+6","3 rows","3 for the scoop",96)}</div><div style="position: absolute; left: 22px; right: 22px; bottom: 28px">{link("Next round","PixelPhone",h=56)}</div>'
out('PixelScoopBPhone','Scoop, raked in, phone',390,844,b)
