import json,math,re
from pixel_art import FIG,NL,BUST,BACK,Art
M=open('rawc/Main.dc.html').read()
core=M[M.index('/*CORE*/'):M.index('/*ENDCORE*/')]
def sub(a,b):
    global core
    assert a in core,a
    core=core.replace(a,b,1)
sub('  face(c) {','  face0(c) {'); sub('  slot(id) {','  slot0(id) {')
sub('  people() {','  people0() {')
sub("'#ffb3a1' : '#c4e4dc'","'#ff9a7a' : '#e6c6cc'")
sub("'0 0 0 5px #ff8a73'","'4px 0 0 4px #ff7a5c'")
sub("'#ffb3a1' : '#f3fbf7'","'#ff9a7a' : '#f6ead0'")
i=core.index("cannotSet: !ok"); j=core.index("setLabel:",i)
core=core[:i]+"cannotSet: !ok, setBg: s.set ? '#4a3a5c' : ok ? '#f2b63c' : '#3a2c4a', setDk: s.set ? '#2c2138' : ok ? '#a8661f' : '#241a30', setInk: ok && !s.set ? '#1c1226' : '#e3d6ea',\n      "+core[j:]
core=re.sub(r"rankBg:.*?suitBg:[^\n]*\n","rankBg: s.sort === 'rank' ? '#6a4b86' : '#3a2c4a', suitBg: s.sort === 'suit' ? '#6a4b86' : '#3a2c4a',\n",core,flags=re.S)

def path(cells):
    # merge horizontal runs
    d='';cells=set(cells)
    for (x,y) in sorted(cells,key=lambda c:(c[1],c[0])):
        if (x-1,y) in cells: continue
        w=1
        while (x+w,y) in cells: w+=1
        d+=f'M{x} {y}h{w}v1h-{w}z'
    return d
def cells(b,ch='#'): return [(x,y) for y,r in enumerate(b) for x,c in enumerate(r) if c in ch]
S={
'h':["..##...##..",".####.####.","###########","###########","###########",".#########.","..#######..","...#####...","....###....",".....#....."],
'd':[".....#.....","....###....","...#####...","..#######..",".#########.","###########",".#########.","..#######..","...#####...","....###....",".....#....."],
's':[".....#.....","....###....","...#####...","..#######..",".#########.","###########","###########","####.#.####",".##..#..##.","....###....","...#####..."],
'c':["....###....","...#####...","...#####...","....###....",".###.#.###.","###########","###########",".###.#.###.",".....#.....","....###....","...#####..."]}
suits={}
for k,b in S.items():
    for r in b: assert len(r)==11,(k,r)
    C=set(cells(b)); sh=[c for c in C if (c[0],c[1]+1) not in C or (c[0]+1,c[1]) not in C]
    hi=[c for c in C if (c[0],c[1]-1) not in C and (c[0]-1,c[1]) not in C and c[0]<5][:2]
    suits[k]=[path(C),path(sh),path(hi)]
court={'K':["#..#..#","#.###.#","#######","#######",".......","#######"],
'Q':["...#...",".#...#.","#..#..#","##.#.##",".......","#######"],
'J':["......#",".....#.","#...#..",".#.#...","..#....",".#.#...","#......"]}
rank={
'A':[".####.","##..##","##..##","######","##..##","##..##","##..##"],
'K':["##..##","##.##.","####..","###...","####..","##.##.","##..##"],
'Q':[".####.","##..##","##..##","##..##","##.###","##..##",".###.#"],
'J':["..####","....##","....##","....##","##..##","##..##",".####."],
'T':["##.#####","##.##.##","##.##.##","##.##.##","##.##.##","##.##.##","##.#####"],
'9':[".####.","##..##","##..##",".#####","....##","...##.",".###.."],
'8':[".####.","##..##","##..##",".####.","##..##","##..##",".####."],
'7':["######","....##","...##.","...##.","..##..","..##..","..##.."],
'6':["..###.",".##...","##....","#####.","##..##","##..##",".####."],
'5':["######","##....","##....","#####.","....##","##..##",".####."],
'4':["...##.","..###.",".####.","##.##.","######","...##.","...##."],
'3':[".####.","##..##","....##","..###.","....##","##..##",".####."],
'2':[".####.","##..##","....##","...##.","..##..",".##...","######"]}
rank={k:path(cells(b)) for k,b in rank.items()}
FJ={k:f.layers() for k,f in FIG.items()}
court={k:path(cells(b)) for k,b in court.items()}
def sprite(b,pal,u=4,style='',extra=''):
    w=max(map(len,b));h=len(b)
    for r in b: assert len(r)==w,(r,len(r),w)
    ps=''.join(f'<path d="{path(cells(b,ch))}" fill="{c}"></path>' for ch,c in pal.items() if cells(b,ch))
    return f'<svg style="display: block; {style}" width="{w*u}" height="{h*u}" viewBox="0 0 {w} {h}" shape-rendering="crispEdges" aria-hidden="true">{ps}{extra}</svg>'
def portrait(name,u=3,style=''): return BUST[name].svg(u,style)
avs=[portrait(k) for k in ('Bia','Marina','Teo')]
you=portrait('You')
def cardback(kind='lattice',u=4,style=''): return BACK[kind].svg(u,style)
crown=sprite(["y...y...y","yy.yyy.yy","yyyyyyyyy","yryyryyry","ooooooooo"],{'y':'#ffd070','r':'#c42f3a','o':'#a8661f'},4)
glass=sprite(["wwwwwwwww","w.......w","w.ii....w","wyiiyiiyw","wyyyyiiyw","wyoyyyyyw","wyooyyyyw","wwwwwwwww"],{'w':'#c9d4dc','i':'#f6ead0','y':'#d98f2a','o':'#a8561f'},4)
coin=sprite([".yyyyy.","yYYyyyo","yYyyyyo","yyyyyyo","yyyyyoo","yyyyooo",".ooooo."],{'y':'#f2b63c','Y':'#ffe9a8','o':'#a8661f'},2)
coin4=coin
def stack(cols):
    n=len(cols);H=4+2*n;out=''
    def put(b,y,p): return ''.join(f'<path transform="translate(0 {y})" d="{path(cells(b,ch))}" fill="{q}"></path>' for ch,q in p.items() if cells(b,ch))
    for i,(c,d,l) in enumerate(cols):
        y=H-3-2*i
        a=["cwwccccccwwc","ccccwwwwcccc"][i%2]
        out+=put([a,"dddddddddddd"] if i else [a,"dddddddddddd",".dddddddddd."],y,{'c':c,'d':d,'w':'#f6ead0'})
    l=cols[-1][2];d=cols[-1][0]
    out+=put(["..LLLLLLLL..",".LLddddddLL.","LLddddddddLL","LLLddddddLLL"][1:] ,H-3-2*n+1-2,{'L':l,'d':d})
    return f'<svg style="display: block; overflow: visible" width="48" height="{H*4}" viewBox="0 0 12 {H}" shape-rendering="crispEdges" aria-hidden="true">{out}</svg>'
G=('#d98f2a','#96571a','#f2b63c');V=('#7a55a0','#4c3268','#9a74c2');B=('#2f8f8a','#1c5c5c','#54b8ae')
hour=sprite(["wwwwwwwww",".w.....w.",".wyyyyyw.","..wyyyw..","...wyw...","..w.y.w..",".w..y..w.",".w.yyy.w.",".wyyyyyw.","wwwwwwwww"],{'w':'#f6ead0','y':'#f2b63c'},4)
# table geometry: 8px raster rounded rect
def rr(x0,y0,x1,y1,r,u=8):
    c=[]
    for y in range(y0,y1,u):
        for x in range(x0,x1,u):
            cx=x+u/2;cy=y+u/2
            dx=max(x0+r-cx,cx-(x1-r),0);dy=max(y0+r-cy,cy-(y1-r),0)
            if dx*dx+dy*dy<=r*r: c.append((x//u,y//u))
    return c
def ell(cx,cy,a,b,u=8):
    return [(x,y) for y in range(100) for x in range(160) if ((x*u+4-cx)/a)**2+((y*u+4-cy)/b)**2<=1]
def shape(c,f): return f'<path transform="scale(8)" d="{path(c)}" fill="{f}"></path>'
def pat(i,c,step):
    return f'<pattern id="{i}" width="{step}" height="{step}" patternUnits="userSpaceOnUse">'+''.join(f'<rect x="{x}" y="{y}" width="4" height="4" fill="{c}"></rect>' for x,y in [(0,0),(step//2,step//2)])+'</pattern>'
def dith(c,pid,off=0): return f'<path d="{pathpx(c)}" fill="url(#{pid})"></path>'
def pathpx(c):
    d='';s=set(c)
    for (x,y) in sorted(s,key=lambda c:(c[1],c[0])):
        if (x-1,y) in s: continue
        w=1
        while (x+w,y) in s: w+=1
        d+=f'M{x*8} {y*8}h{w*8}v8h-{w*8}z'
    return d
bricks=''.join(f'<rect x="{x}" y="{y}" width="{w}" height="4"></rect>' for x,y,w in [(0,0,64),(0,32,64)])+'<rect x="16" y="0" width="4" height="32"></rect><rect x="48" y="32" width="4" height="32"></rect>'
inner=rr(104,88,1176,544,216);iset=set(inner)
felt=[c for c in inner]
line=[c for c in rr(120,96,1160,536,208)];ls=set(line)
edge=[c for c in line if any((c[0]+a,c[1]+b) not in ls for a,b in((1,0),(-1,0),(0,1),(0,-1)))]
bg=f'''<svg style="position: absolute; left: 0; top: 0" width="1280" height="800" viewBox="0 0 1280 800" shape-rendering="crispEdges" aria-hidden="true"><defs><pattern id="brick" width="64" height="64" patternUnits="userSpaceOnUse"><g fill="#21182c">{bricks}</g></pattern>{pat('d1','#7b2c46',8)}{pat('d2','#7b2c46',16)}{pat('d3','#8f3a52',16)}{pat('dk','#4a1730',8)}{pat('w1','#8a4a26',16)}</defs>
<rect width="1280" height="800" fill="#17101f"></rect><rect width="1280" height="800" fill="url(#brick)"></rect>
{shape(rr(72,72,1208,592,240),'#0c0812')}{shape(rr(72,56,1208,576,240),'#5a2c1c')}{shape(rr(72,56,1208,560,240),'#a35a2a')}<path d="{pathpx(rr(72,56,1208,560,240))}" fill="url(#w1)"></path>
{shape(rr(96,80,1184,552,224),'#3a1220')}{shape(felt,'#64203a')}<path d="{pathpx([c for c in felt if c not in set(ell(640,316,540,228))])}" fill="url(#dk)"></path><path d="{pathpx(ell(640,308,440,204))}" fill="url(#d2)"></path><path d="{pathpx(ell(640,308,344,168))}" fill="url(#d1)"></path>{shape(edge,'#a8505f')}</svg>'''
def n(c,dk=None,l=None): return f'4px 0 0 {c}, -4px 0 0 {c}, 0 4px 0 {dk or c}, 0 -4px 0 {l or c}'
FIGP=''.join('<path d="{{ s.f%d }}" fill="{{ s.g%d }}"></path>'%(k,k) for k in range(NL))
def cardart(): return '<svg style="position: absolute; left: 0; top: 0; display: block" width="100%" height="100%" viewBox="0 0 38 56" shape-rendering="crispEdges" aria-hidden="true">'+FIGP+'<g transform="translate(8 29) scale(2)"><path d="{{ s.path }}" fill="{{ s.color }}"></path><path d="{{ s.sh }}" fill="{{ s.dark }}"></path><path d="{{ s.hi }}" fill="#fff8e6"></path></g><path transform="translate(1 1) scale(3)" d="{{ s.rank }}" fill="{{ s.color }}"></path></svg>'
def card(u=2,b=4):
    return '<button aria-label="{{ s.aria }}" onClick="{{ s.tap }}" onPointerDown="{{ s.down }}" onPointerMove="{{ s.move }}" onPointerUp="{{ s.up }}" onPointerCancel="{{ s.up }}" style="position: absolute; left: %gpx; top: %gpx; width: %gpx; height: %gpx; padding: 0; border: 0; border-radius: 0; background: #f6ead0; color: {{ s.color }}; touch-action: none; transform: {{ s.tf }}; z-index: {{ s.z }}; box-shadow: {{ s.shadow }}">\n'%(b,b,38*u,56*u)+cardart()+'\n</button>'
def cardstatic(c,u=2,b=4,style=''):
    """A face-up card as plain markup, e.g. cardstatic('Kh')."""
    K={'s':('#2a2036','#120b1a'),'h':('#c42f3a','#7f1a2c'),'d':('#2562b8','#173c7c'),'c':('#1f7a4a','#0f4a2e')}[c[1]]
    f=FIG.get(c); p=suits[c[1]]
    inner=''.join(f'<path d="{d}" fill="{q}"></path>' for d,q in f.layers()) if f else f'<g transform="translate(8 29) scale(2)"><path d="{p[0]}" fill="{K[0]}"></path><path d="{p[1]}" fill="{K[1]}"></path><path d="{p[2]}" fill="#fff8e6"></path></g>'
    return f'<div style="position: relative; width: {38*u}px; height: {56*u}px; margin: {b}px; background: #f6ead0; box-shadow: {b}px 0 0 #f6ead0, -{b}px 0 0 #f6ead0, 0 -{b}px 0 #f6ead0, 0 {b}px 0 #c9a97c, 0 {2*b}px 0 rgba(12,8,18,.6); {style}"><svg style="display: block" width="{38*u}" height="{56*u}" viewBox="0 0 38 56" shape-rendering="crispEdges" role="img" aria-label="{c}">{inner}<path transform="translate(1 1) scale(3)" d="{rank[c[0]]}" fill="{K[0]}"></path></svg></div>'
def btn(txt,click,bg,dk,ink='#f6ead0',extra=''):
    return f'<button onClick="{{{{ {click} }}}}" style="height: 44px; padding: 0 16px; border: 0; border-radius: 0; background: {bg}; box-shadow: {n(bg,dk)}; color: {ink}; font-size: 16px; font-weight: 400{extra}">{txt}</button>'
seats=[('BIA','left: 426px; top: 12px; width: 428px'),('MARINA','left: 16px; top: 196px; width: 208px'),('TEO','left: 1056px; top: 196px; width: 208px')]
def plaque(t): return f'<div style="position: absolute; left: -8px; bottom: -8px; padding: 0 6px; background: #f6ead0; box-shadow: 0 4px 0 #c9a97c; color: #1c1226; font-size: 16px; line-height: 20px">{t}</div>'
def minis(i,w=12,h=16,g=4): return f'<div aria-hidden="true" style="display: flex; flex-direction: column; align-items: center; gap: {g}px"><sc-for list="{{{{ p{i}.backs }}}}" as="b" hint-placeholder-count="3"><div style="display: flex; gap: {g}px"><sc-for list="{{{{ b }}}}" as="c" hint-placeholder-count="5"><div style="width: {w}px; height: {h}px; background: {{{{ c.bg }}}}; box-shadow: inset 0 0 0 2px {{{{ c.bd }}}}"></div></sc-for></div></sc-for></div>'
def pod(i):
    face=f'<div style="position: relative; width: 72px; height: 84px; box-shadow: {n("#1c1226")}">{avs[i]}{plaque("{{ p%d.pos }}"%i)}<sc-if value="{{{{ p{i}.lead }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="position: absolute; left: 18px; top: -20px">{crown}</div></sc-if></div>'
    who=f'<div style="width: {110 if i==0 else 100}px"><div style="font-size: 16px; line-height: 20px">{{{{ p{i}.name }}}}</div><div style="font-size: 32px; line-height: 38px; color: {{{{ p{i}.ink }}}}">{{{{ p{i}.score }}}}</div><div style="font-size: 16px; line-height: 20px; color: #cdb9d8">Last {{{{ p{i}.last }}}}</div></div>'
    st=f'<div style="display: flex; align-items: center; gap: 12px">{minis(i)}<div style="width: 92px; font-size: 16px; line-height: 20px; color: {{{{ p{i}.statusColor }}}}">{{{{ p{i}.short }}}}</div></div>'
    return f'<sc-if value="{{{{ p{i} }}}}" hint-placeholder-val="{{{{ true }}}}"><div style="position: absolute; {seats[i][1]}; box-sizing: border-box; padding: 12px; background: #2a1f38; box-shadow: 4px 0 0 {{{{ p{i}.rim }}}}, -4px 0 0 {{{{ p{i}.rim }}}}, 0 -4px 0 {{{{ p{i}.rim }}}}, 0 4px 0 {{{{ p{i}.rimdk }}}}, 0 8px 0 #0c0812, 4px 8px 0 #0c0812; display: flex; flex-wrap: wrap; align-items: center; gap: 16px 12px">{face}{who}{st}</div></sc-if>'
youpod=f'<div style="position: absolute; left: 16px; top: 16px; width: 300px; height: 84px; display: flex; align-items: center; gap: 14px"><div style="position: relative; width: 72px; height: 84px; box-shadow: {n("#f2b63c","#a8661f")}">{you}{plaque("2nd")}</div><div><div style="font-size: 16px; line-height: 20px; color: #cdb9d8">Round 4 of 10</div><div style="display: flex; gap: 10px; align-items: baseline"><span style="font-size: 16px">You</span><span style="font-size: 32px; line-height: 38px; color: #ffd070">+14</span></div><div style="font-size: 16px; line-height: 20px; color: #cdb9d8">Last +9</div></div></div>'
html=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Pixel table</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap">
<style>
body{{margin:0;background:#17101f}}
a{{color:#ffd070}}a:hover{{color:#ffe9a8}}
button{{font:inherit;cursor:pointer}}
button:focus-visible{{outline:4px solid #fff;outline-offset:4px}}
@keyframes glint{{0%,86%{{opacity:0}}87%,93%{{opacity:1}}94%,100%{{opacity:0}}}}
.glint{{animation:glint 5s steps(1) infinite}}
@media (prefers-reduced-motion:reduce){{.glint{{animation:none}}}}
</style>
</helmet>
<div style="position: relative; width: 1280px; height: 800px; box-sizing: border-box; overflow: hidden; background: #17101f; color: #f6ead0; font-family: Silkscreen, 'Pixelify Sans', 'Courier New', monospace; font-size: 16px; line-height: 1.2; user-select: none">
{bg}
{youpod}
<div style="position: absolute; right: 24px; top: 16px">{btn('Points guide','noop','#3a2c4a','#241a30')}</div>
<div aria-hidden="true" style="position: absolute; left: 148px; top: 424px; display: flex; align-items: flex-end; gap: 4px">{stack([V,V,G,G])}{stack([B,G])}</div>
<div aria-hidden="true" style="position: absolute; left: 980px; top: 484px; display: flex; align-items: flex-end; gap: 4px">{stack([B])}{stack([G,V,B])}</div>
<div aria-hidden="true" style="position: absolute; left: 164px; top: 416px"><svg class="glint" style="opacity: 0; display: block" width="20" height="20" viewBox="0 0 5 5" shape-rendering="crispEdges"><path d="M2 0h1v5h-1zM0 2h5v1h-5z" fill="#fff8e6"></path></svg></div>
<div aria-hidden="true" style="position: absolute; left: 936px; top: 128px">{glass}</div>
{''.join(pod(i) for i in range(3))}
<div style="position: absolute; left: 244px; top: 134px; width: 872px; display: flex; flex-direction: column; gap: 12px">
<sc-for list="{{{{ rows }}}}" as="r" hint-placeholder-count="3">
<div style="display: grid; grid-template-columns: 150px 452px 230px; gap: 20px; align-items: center">
<div style="text-align: right"><div style="font-size: 24px; line-height: 28px; font-weight: 400">{{{{ r.label }}}}</div></div>
<div style="display: flex; justify-content: center; gap: 8px; box-shadow: {{{{ r.ring }}}}">
<sc-for list="{{{{ r.slots }}}}" as="s" hint-placeholder-count="5">
<div data-slot="{{{{ s.id }}}}" style="position: relative; width: 84px; height: 120px">
<sc-if value="{{{{ s.empty }}}}" hint-placeholder-val="{{{{ false }}}}"><button aria-label="{{{{ s.aria }}}}" onClick="{{{{ s.tap }}}}" style="position: absolute; left: 4px; top: 4px; width: 76px; height: 112px; padding: 0; border: 0; border-radius: 0; background: #451529; box-shadow: {{{{ s.well }}}}"></button></sc-if>
<sc-if value="{{{{ s.has }}}}" hint-placeholder-val="{{{{ true }}}}">
{card()}</sc-if>
</div>
</sc-for>
</div>
<sc-if value="{{{{ r.shown }}}}" hint-placeholder-val="{{{{ false }}}}"><div><div style="font-size: 16px; line-height: 22px">{{{{ r.name }}}}</div><div style="margin-top: 4px; font-size: 16px; line-height: 20px; color: {{{{ r.noteColor }}}}">{{{{ r.note }}}}</div></div></sc-if>
</div>
</sc-for>
</div>
<div style="position: absolute; left: 32px; right: 32px; top: 596px; height: 44px; display: flex; align-items: center; justify-content: space-between">
<div style="display: flex; align-items: center; gap: 16px">{btn('Sort by rank','sortRank','{{ rankBg }}','#241a30')}{btn('Sort by suit','sortSuit','{{ suitBg }}','#241a30')}{btn('Clear table','clear','#17101f','#4c3764')}</div>
<div style="display: flex; align-items: center; gap: 16px">
<div style="width: 250px; text-align: right; font-size: 16px; line-height: 20px; color: #e3d6ea">{{{{ hint }}}}</div>
<div style="display: flex; align-items: center; gap: 12px; padding: 0 12px; height: 44px; background: #0c0812; box-shadow: {n('#4c3764')}">{hour}<div style="width: 104px; text-align: center; font-size: 40px; line-height: 44px; font-weight: 400; color: {{{{ clockColor }}}}">{{{{ clock }}}}</div></div>
<button onClick="{{{{ setHand }}}}" disabled="{{{{ cannotSet }}}}" style="width: 168px; height: 44px; margin-left: 4px; border: 0; border-radius: 0; background: {{{{ setBg }}}}; box-shadow: 4px 0 0 {{{{ setBg }}}}, -4px 0 0 {{{{ setBg }}}}, 0 -4px 0 {{{{ setBg }}}}, 0 4px 0 {{{{ setDk }}}}, 0 8px 0 #0c0812; color: {{{{ setInk }}}}; font-size: 16px; font-weight: 400">{{{{ setLabel }}}}</button>
</div>
</div>
<div data-slot="tray" style="position: absolute; left: 32px; top: 656px; width: 1216px; height: 132px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 8px; background: #221830; box-shadow: {n('#4c3764')}">
<sc-if value="{{{{ trayEmpty }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="display: flex; align-items: center; gap: 32px"><div><div style="font-size: 24px; font-weight: 400">{{{{ trayTitle }}}}</div><div style="margin-top: 4px; font-size: 16px; color: #e3d6ea">{{{{ trayText }}}}</div></div></div></sc-if>
<sc-for list="{{{{ tray }}}}" as="s" hint-placeholder-count="5">
<div data-slot="{{{{ s.id }}}}" style="position: relative; width: 84px; height: 120px">
{card()}
</div>
</sc-for>
</div>
<div aria-hidden="true" style="position: absolute; inset: 0; z-index: 80; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(8,4,14,0.07) 0 2px, transparent 2px 4px)"></div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"players":{{"editor":"enum","options":["2","3","4"],"default":"4"}},"fourColor":{{"editor":"boolean","default":true}},"$preview":{{"width":1280,"height":800}}}}'>
class Component extends DCLogic {{
  constructor(p) {{
    super(p);
    this.state = Object.assign({{ sel: null, drag: null, set: false, t: 72, sort: 'rank', active: 'mid' }}, this.start());
  }}
  start() {{ return this.deal('', '5c 6d 7s', 'Ah Jh 8h 6h 3h'); }}
  CORE_HERE
  face(c) {{
    const o = this.face0(c), two = this.props.fourColor === false, P = {json.dumps(suits)}, F = {json.dumps(FJ,separators=(',',':'))}, R = {json.dumps(rank)};
    const K = two ? {{ s: ['#2a2036', '#120b1a'], h: ['#c42f3a', '#7f1a2c'], d: ['#c42f3a', '#7f1a2c'], c: ['#2a2036', '#120b1a'] }}
      : {{ s: ['#2a2036', '#120b1a'], h: ['#c42f3a', '#7f1a2c'], d: ['#2562b8', '#173c7c'], c: ['#1f7a4a', '#0f4a2e'] }};
    const p = P[c[1]], k = K[c[1]];
    const f = F[c], z = 'M0 0'; Object.assign(o, {{ path: f ? z : p[0], sh: f ? z : p[1], hi: f ? z : p[2], color: k[0], dark: k[1], rank: R[c[0]] }});
    for (let i = 0; i < {NL}; i++) {{ o['f' + i] = f && f[i] ? f[i][0] : z; o['g' + i] = f && f[i] ? f[i][1] : 'none'; }}
    return o;
  }}
  slot(id) {{
    const u = this.unit || 4, o = this.slot0(id), s = this.state, sel = s.sel === id, d = s.drag && s.drag.id === id ? s.drag : null;
    const q = (v) => Math.round(v / u) * u, side = (n, c) => n + 'px 0 0 ' + c + ', -' + n + 'px 0 0 ' + c + ', 0 ' + n + 'px 0 ' + c + ', 0 -' + n + 'px 0 ' + c;
    const lit = '#ffd070', e = s.sel && !sel ? '#f2b63c' : '#a8505f', b = side(u, '#f6ead0');
    o.well = side(u, e);
    o.tf = d ? 'translate(' + q(d.x) + 'px,' + (q(d.y) - 2 * u) + 'px)' : sel ? 'translate(0px,-' + 2 * u + 'px)' : 'none';
    o.shadow = sel ? b + ', ' + [[u, u], [-u, u], [u, -u], [-u, -u]].map((a) => a[0] + 'px ' + a[1] + 'px 0 ' + lit).join(', ') + ', ' + side(2 * u, lit)
      : d ? b + ', 8px 16px 0 4px rgba(12,8,18,.55)' : u + 'px 0 0 #f6ead0, -' + u + 'px 0 0 #f6ead0, 0 -' + u + 'px 0 #f6ead0, 0 ' + u + 'px 0 #c9a97c, 0 ' + 2 * u + 'px 0 rgba(12,8,18,.6)';
    return o;
  }}
  people() {{
    return this.people0().map((p) => {{
      p.lead = p.pos === '1st'; p.ink = p.total < 0 ? '#ff9a7a' : '#ffd070'; p.rim = p.ready ? '#f2b63c' : '#8a6aa6'; p.rimdk = p.ready ? '#a8661f' : '#4c3764';
      let k = p.placed; p.backs = [3, 5, 5].map((z) => {{ const b = []; for (let i = 0; i < z; i++) {{ const on = k-- > 0; b.push({{ bg: on ? '#c8405a' : '#1c1428', bd: on ? '#f6ead0' : '#5a4570' }}); }} return b; }});
      p.statusColor = p.ready ? '#ffd070' : '#e3d6ea';
      return p;
    }});
  }}
  renderVals() {{
    const v = this.common();
    return Object.assign(v, {{ p0: v.opps[0], p1: v.opps[1], p2: v.opps[2], noop: () => {{}} }});
  }}
}}
</script>
</body>
</html>
'''
html=html.replace('CORE_HERE',core.replace('/*CORE*/','').strip()).replace("4px 0 0 4px #ff7a5c","0 0 0 8px #ff7a5c")
open('project/PixelTable.dc.html','w').write(html)

# ---------- more pixel pages built from the same kit
def page(name,title,w,h,body,start=None,vals=None,interactive=True,unit=4,ctor=''):
    """Write project/<name>.dc.html: body replaces the table screen; start/vals replace those methods."""
    t=html.replace('<title>Pixel table</title>',f'<title>{title}</title>')
    a=t.index('<div style="position: relative; width: 1280px; height: 800px');b=t.index('</x-dc>')
    root=t[a:t.index('\n',a)].replace('width: 1280px; height: 800px',f'width: {w}px; height: {h}px')
    t=t[:a]+root+'\n'+body+'\n<div aria-hidden="true" style="position: absolute; inset: 0; z-index: 80; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(8,4,14,0.07) 0 2px, transparent 2px 4px)"></div>\n</div>\n'+t[b:]
    t=t.replace('"$preview":{"width":1280,"height":800}',f'"$preview":{{"width":{w},"height":{h}}}')
    if start: t=t.replace("start() { return this.deal('', '5c 6d 7s', 'Ah Jh 8h 6h 3h'); }",start)
    if vals:
        i=t.rindex('  renderVals()');j=t.rindex('}\n</script>'); t=t[:i]+vals+'\n'+t[j:]
    if unit!=4: t=t.replace("    super(p);","    super(p);\n    this.unit = %d;"%unit)
    if not interactive:
        i=t.index('<script type="text/x-dc"'); t=t[:i]+f'<script type="text/x-dc" data-dc-script data-props=\'{{"$preview":{{"width":{w},"height":{h}}}}}\'>\nclass Component extends DCLogic {{\n  renderVals() {{ return {{}}; }}\n}}\n</script>\n</body>\n</html>\n'
    open(f'project/{name}.dc.html','w').write(t)
def wall(w,h,rest=''): return f'<svg style="position: absolute; left: 0; top: 0" width="{w}" height="{h}" viewBox="0 0 {w} {h}" shape-rendering="crispEdges" aria-hidden="true"><defs><pattern id="brick" width="64" height="64" patternUnits="userSpaceOnUse"><g fill="#21182c">{bricks}</g></pattern>{pat("d1","#7b2c46",8)}{pat("d2","#7b2c46",16)}{pat("dk","#4a1730",8)}{pat("w1","#8a4a26",16)}</defs><rect width="{w}" height="{h}" fill="#17101f"></rect><rect width="{w}" height="{h}" fill="url(#brick)"></rect>{rest}</svg>'
if __name__=='__main__':
    # phone
    felt_=f'<rect x="0" y="180" width="390" height="16" fill="#a35a2a"></rect><rect x="0" y="180" width="390" height="16" fill="url(#w1)"></rect><rect x="0" y="196" width="390" height="376" fill="#64203a"></rect><rect x="0" y="196" width="390" height="24" fill="url(#dk)"></rect><rect x="0" y="548" width="390" height="24" fill="url(#dk)"></rect><rect x="0" y="236" width="390" height="296" fill="url(#d2)"></rect><rect x="48" y="276" width="296" height="216" fill="url(#d1)"></rect><rect x="0" y="204" width="390" height="4" fill="#a8505f"></rect><rect x="0" y="560" width="390" height="4" fill="#a8505f"></rect><rect x="0" y="572" width="390" height="12" fill="#a35a2a"></rect><rect x="0" y="572" width="390" height="12" fill="url(#w1)"></rect><rect x="0" y="584" width="390" height="8" fill="#5a2c1c"></rect>'
    def ppod(i): return f'<sc-if value="{{{{ p{i} }}}}" hint-placeholder-val="{{{{ true }}}}"><div style="width: 112px; height: 114px; box-sizing: border-box; padding: 6px; background: #2a1f38; box-shadow: 3px 0 0 {{{{ p{i}.rim }}}}, -3px 0 0 {{{{ p{i}.rim }}}}, 0 -3px 0 {{{{ p{i}.rim }}}}, 0 3px 0 {{{{ p{i}.rimdk }}}}"><div style="display: flex; gap: 8px"><div style="position: relative; width: 48px; height: 56px">{portrait(["Bia","Marina","Teo"][i],2)}</div><div style="padding-top: 2px"><div style="font-size: 16px; line-height: 18px; color: #cdb9d8">{{{{ p{i}.pos }}}}</div><div style="font-size: 16px; line-height: 24px; color: {{{{ p{i}.ink }}}}">{{{{ p{i}.score }}}}</div></div></div><div style="margin-top: 7px; display: flex; align-items: center; justify-content: space-between"><div style="font-size: 12px; line-height: 14px">{{{{ p{i}.name }}}}</div>{minis(i,6,9,2)}</div></div></sc-if>'
    C15=card(1.5,3)
    body=wall(390,844,felt_)+f"""
<div style="position: absolute; left: 15px; right: 15px; top: 52px; display: flex; justify-content: space-between">{''.join(ppod(i) for i in range(3))}</div>
<div style="position: absolute; left: 0; right: 0; top: 222px; display: flex; flex-direction: column; align-items: center; gap: 14px">
<sc-for list="{{{{ rows }}}}" as="r" hint-placeholder-count="3"><div aria-label="{{{{ r.label }}}}" style="display: flex; gap: 6px; height: 96px"><sc-for list="{{{{ r.slots }}}}" as="s" hint-placeholder-count="5"><div data-slot="{{{{ s.id }}}}" style="position: relative; width: 63px; height: 90px">
<sc-if value="{{{{ s.empty }}}}" hint-placeholder-val="{{{{ false }}}}"><button aria-label="{{{{ s.aria }}}}" onClick="{{{{ s.tap }}}}" style="position: absolute; left: 3px; top: 3px; width: 57px; height: 84px; padding: 0; border: 0; border-radius: 0; background: #451529; box-shadow: {{{{ s.well }}}}"></button></sc-if>
<sc-if value="{{{{ s.has }}}}" hint-placeholder-val="{{{{ true }}}}">{C15}</sc-if></div></sc-for></div></sc-for></div>
<div data-slot="tray" style="position: absolute; left: 0; right: 0; top: 598px; height: 172px">
<sc-if value="{{{{ trayEmpty }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="padding: 44px 24px 0; text-align: center"><div style="font-size: 16px; line-height: 22px">{{{{ trayTitle }}}}</div><div style="margin-top: 6px; font-size: 14px; line-height: 18px; color: #e3d6ea">{{{{ trayText }}}}</div></div></sc-if>
<sc-for list="{{{{ tray }}}}" as="s" hint-placeholder-count="5"><div data-slot="{{{{ s.id }}}}" style="position: absolute; left: {{{{ s.left }}}}; top: {{{{ s.top }}}}; width: 63px; height: 90px">{C15}</div></sc-for></div>
<div style="position: absolute; left: 18px; right: 18px; bottom: 26px; height: 44px; display: flex; gap: 14px"><div style="width: 118px; text-align: center; font-size: 32px; line-height: 44px; background: #0c0812; box-shadow: {n('#4c3764')}; color: {{{{ clockColor }}}}">{{{{ clock }}}}</div>
<button onClick="{{{{ setHand }}}}" disabled="{{{{ cannotSet }}}}" style="flex: 1; height: 44px; margin: 0 4px; padding: 0; border: 0; border-radius: 0; background: {{{{ setBg }}}}; box-shadow: 4px 0 0 {{{{ setBg }}}}, -4px 0 0 {{{{ setBg }}}}, 0 -4px 0 {{{{ setBg }}}}, 0 4px 0 {{{{ setDk }}}}; color: {{{{ setInk }}}}; font-size: 16px">{{{{ setLabel }}}}</button></div>"""
    page('PixelPhone','Pixel, on a phone',390,844,body,unit=3,vals="""  renderVals() {
    const v = this.common(), n = v.tray.length, per = n > 7 ? 7 : n;
    v.tray.forEach((s, i) => { const row = Math.floor(i / 7), len = Math.min(7, n - row * 7), pitch = len > 5 ? 49 : 69;
      s.left = Math.round((390 - (len - 1) * pitch - 63) / 2) + (i % 7) * pitch + 'px'; if (pitch < 60 && this.state.sel !== s.id && !(this.state.drag && this.state.drag.id === s.id)) s.shadow += ', -6px 0 0 #9c7a52, 0 -6px 0 #9c7a52';\n      s.top = (n > 7 ? row * 80 : 38) + 'px'; });
    return Object.assign(v, { p0: v.opps[0], p1: v.opps[1], p2: v.opps[2] });
  }""")
    # deck sheet
    big=lambda c: cardstatic(c,4,4)
    lab=lambda t,x,y: f'<div style="position: absolute; left: {x}px; top: {y}px; font-size: 16px; line-height: 20px; color: #cdb9d8">{t}</div>'
    at=lambda h,x,y: f'<div style="position: absolute; left: {x}px; top: {y}px">{h}</div>'
    b=wall(1280,800,f'{shape(rr(24,24,1256,536,24),"#a35a2a")}<path d="{pathpx(rr(24,24,1256,536,24))}" fill="url(#w1)"></path>{shape(rr(40,40,1240,520,16),"#64203a")}<path d="{pathpx(rr(40,40,1240,520,16))}" fill="url(#d2)"></path><path d="{pathpx(ell(640,280,460,200))}" fill="url(#d1)"></path>')
    for i,c in enumerate(('Ks','Qh','Jd','Ac')): b+=at(big(c),64+i*168,64)
    for i,c in enumerate('Kh Kd Kc As Qs Qd Qc Ah Js Jh Jc Ad'.split()): b+=at(cardstatic(c),772+i%4*112,64+i//4*132)
    for i,c in enumerate('Ts 9h 8d 7c 6s 5h 4d'.split()): b+=at(cardstatic(c),64+i*96,336)
    for i,(k,nm) in enumerate((('lattice','Keyhole'),('moon','Moonlit'),('palm','Palm court'))): b+=at(f'<div style="box-shadow: {n("#f6ead0","#c9a97c")}, 0 12px 0 #0c0812">{cardback(k,6)}</div>',72+i*152,584)+lab(nm,68+i*152,768)
    b+=lab('Card backs',68,548)+lab('Players',560,548)+lab('Chips',1000,548)
    for i,k in enumerate(('You','Bia','Marina','Teo')): b+=at(f'<div style="box-shadow: {n("#f2b63c","#a8661f") if i==0 else n("#8a6aa6","#4c3764")}">{portrait(k,3)}</div>',564+i*100,592)+lab(k,560+i*100,692)
    for i,q in enumerate(([V,V,G,G,G],[B,B,V],[G])): b+=at(f'<div style="height: 88px; display: flex; align-items: flex-end">{stack(q)}</div>',1004+i*72,588)
    b+=at(crown,1008,720)+at(glass,1076,708)+at(hour,1144,700)
    page('PixelCards','Pixel deck',1280,800,b,interactive=False)
