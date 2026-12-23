import re,json,subprocess,types
# load the kit without letting it write its own page
src=open('build_pixel.py').read()
src=re.sub(r"^open\([^\n]*'w'\)[^\n]*$","pass",src,flags=re.M)
src=re.sub(r"^if __name__.*","if False:",src,flags=re.M)
K=types.ModuleType('kit');K.__file__='build_pixel.py';exec(compile(src,'build_pixel.py','exec'),K.__dict__)
path,cells,sprite,n,btn,rr,ell,shape,pathpx,rank=K.path,K.cells,K.sprite,K.n,K.btn,K.rr,K.ell,K.shape,K.pathpx,K.rank
CREAM='#f6ead0';GOLD='#f2b63c';LIT='#ffd070';CORAL='#ff7a5c';INK='#1c1226'
MS={'h':[".##.##.","#######","#######","#######",".#####.","..###..","...#..."],'d':["...#...","..###..",".#####.","#######",".#####.","..###..","...#..."],
's':["...#...","..###..",".#####.","#######","#######","##.#.##","..###.."],'c':["..###..","..###..","##.#.##","#######","##.#.##","...#...","..###.."]}
MS={k:path(cells(b)) for k,b in MS.items()}
F={
'A':".###.|#...#|#...#|#####|#...#|#...#|#...#",'B':"####.|#...#|#...#|####.|#...#|#...#|####.",'C':".####|#....|#....|#....|#....|#....|.####",
'D':"####.|#...#|#...#|#...#|#...#|#...#|####.",'E':"#####|#....|#....|####.|#....|#....|#####",'F':"#####|#....|#....|####.|#....|#....|#....",
'G':".####|#....|#....|#..##|#...#|#...#|.####",'H':"#...#|#...#|#...#|#####|#...#|#...#|#...#",'I':"###|.#.|.#.|.#.|.#.|.#.|###",
'K':"#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#",'L':"#....|#....|#....|#....|#....|#....|#####",'M':"#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#",
'N':"#...#|##..#|#.#.#|#..##|#...#|#...#|#...#",'O':".###.|#...#|#...#|#...#|#...#|#...#|.###.",'P':"####.|#...#|#...#|####.|#....|#....|#....",
'R':"####.|#...#|#...#|####.|#.#..|#..#.|#...#",'S':".####|#....|#....|.###.|....#|....#|####.",'T':"#####|..#..|..#..|..#..|..#..|..#..|..#..",
'U':"#...#|#...#|#...#|#...#|#...#|#...#|.###.",'V':"#...#|#...#|#...#|#...#|#...#|.#.#.|..#..",'W':"#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#",'Y':"#...#|#...#|.#.#.|..#..|..#..|..#..|..#..",
' ':"..|..|..|..|..|..|..",
'0':".####.|##..##|##..##|##..##|##..##|##..##|.####.",'1':".##|###|.##|.##|.##|.##|.##",'2':".####.|##..##|....##|...##.|..##..|.##...|######",
'3':".####.|##..##|....##|..###.|....##|##..##|.####.",'4':"...##.|..###.|.####.|##.##.|######|...##.|...##.",'5':"######|##....|##....|#####.|....##|##..##|.####.",
'6':"..###.|.##...|##....|#####.|##..##|##..##|.####.",'7':"######|....##|...##.|...##.|..##..|..##..|..##..",'8':".####.|##..##|##..##|.####.|##..##|##..##|.####.",
'9':".####.|##..##|##..##|.#####|....##|...##.|.###..",'+':"......|..##..|..##..|######|..##..|..##..|......",'−':".....|.....|.....|#####|.....|.....|....."}
def gcells(t,step=0):
    x=0;out=[]
    for i,ch in enumerate(t):
        b=F[ch].split('|');out+=[(x+a,y-step*i) for a,y in cells(b)];x+=len(b[0])+1
    if step: m=min(c[1] for c in out);out=[(a,b-m) for a,b in out]
    return out,x-1
def word(t,u=4,c=CREAM,sh='#0c0812',step=0,style=''):
    g,w=gcells(t,step);h=max(y for _,y in g)+2 if step else 8
    s=f'<path d="{path([(a,b+1) for a,b in g])}" fill="{sh}"></path>' if sh else ''
    return f'<svg style="display: block; flex: none; {style}" width="{w*u}" height="{h*u}" viewBox="0 0 {w} {h}" shape-rendering="crispEdges" role="img" aria-label="{t.capitalize()}">{s}<path d="{path(g)}" fill="{c}"></path></svg>'
NUM={}
for t in ['0']+[s+str(i) for i in range(1,61) for s in '+−']+['+0','−78']:
    g,w=gcells(t);NUM[t]=[path(g),path([(a,b+1) for a,b in g]),w]
def numsvg(v,u,cls=''):  # bound number: v has .d .s .vb .w4 etc
    return f'<svg {cls} style="display: block; flex: none" width="{{{{ {v}.w{u} }}}}" height="{8*u}" viewBox="{{{{ {v}.vb }}}}" shape-rendering="crispEdges" role="img" aria-label="{{{{ {v}.t }}}}"><path d="{{{{ {v}.s }}}}" fill="{{{{ {v}.dk }}}}"></path><path d="{{{{ {v}.d }}}}" fill="{{{{ {v}.c }}}}"></path></svg>'
YOU=(["...hhhhhh...","..hhhhhhhh..",".hhhhhhhhhh.",".hhhsssshhh.",".hssssssssh.","..ssessess..","..ssssssss..","..ssssssss..","...ssmmss...","....ssss....","..cccwwccc..",".ccccwwcccc."],
 {'h':'#3a2620','s':'#d99f70','e':INK,'m':'#9c4238','c':'#2f8f8a','w':CREAM},'#a8661f')
def portraits():
    P=K.__dict__
    you=P.get('you_av') or P.get('avYou') or (P['avs'][3] if len(P['avs'])>3 else sprite(YOU[0],YOU[1],4,f'background: {YOU[2]}'))
    return {'You':you,'Bia':P['avs'][0],'Marina':P['avs'][1],'Teo':P['avs'][2]}
from pixel_art import BUST,BACK as BK,Art
PORT={k:BUST[k].svg(2) for k in BUST}
def head(nm,w,h,style=''): return f'<div style="width: {w}px; height: {h}px; overflow: hidden; {style}">{sized(PORT[nm],w)}</div>'
def sized(svg,w):
    vb=re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"',svg);a,b=float(vb[1]),float(vb[2])
    return re.sub(r'width="[\d.]+" height="[\d.]+"',f'width="{w}" height="{round(w*b/a)}"',svg,count=1)
FONT='''<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap">'''
def page(name,title,w,h,body,js,props=None):
    doc=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONT}
<style>
body{{margin:0;background:#17101f}}
a{{color:#ffd070}}a:hover{{color:#ffe9a8}}
button{{font:inherit;cursor:pointer}}
button:focus-visible,a:focus-visible{{outline:4px solid #fff;outline-offset:4px}}
@keyframes pop{{from{{transform:translateY(16px)}}60%{{transform:translateY(-8px)}}to{{transform:none}}}}
@keyframes tw{{0%,49%{{opacity:1}}50%,100%{{opacity:.25}}}}
@keyframes stamp{{from{{transform:translateY(-24px)}}to{{transform:none}}}}
.pop{{animation:pop .32s steps(4)}}
.tw{{animation:tw 1.2s steps(1) infinite}}.tw2{{animation:tw .9s steps(1) .4s infinite}}
.stamp{{animation:stamp .2s steps(3)}}
@media (prefers-reduced-motion:reduce){{.pop,.tw,.tw2,.stamp{{animation:none}}}}
</style>
</helmet>
<div style="position: relative; width: {w}px; height: {h}px; box-sizing: border-box; overflow: hidden; background: #17101f; color: {CREAM}; font-family: Silkscreen, 'Courier New', monospace; font-size: 16px; line-height: 20px; font-weight: 400; user-select: none">
{body}
<div aria-hidden="true" style="position: absolute; inset: 0; z-index: 80; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(8,4,14,0.07) 0 2px, transparent 2px 4px)"></div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{json.dumps(dict(props or {},**{"$preview":{"width":w,"height":h}}),separators=(",",":"))}'>
{js}
</script>
</body>
</html>
'''
    open(f'/tmp/pm_{name}.js','w').write('class DCLogic{constructor(p){this.props=p||{}}setState(o){Object.assign(this.state,typeof o=="function"?o(this.state):o)}}\n'+js+'\nmodule.exports=Component;')
    subprocess.run(['node','-e',f'const C=require("/tmp/pm_{name}.js");const c=new C({{}});c.renderVals();'],check=True)
    for t in ('div','svg','sc-for','sc-if','button'): assert doc.count('<'+t)-doc.count('<'+t+'>')*0==doc.count('</'+t+'>'),(name,t,doc.count('<'+t),doc.count('</'+t+'>'))
    open(f'project/{name}.dc.html','w').write(doc)
BRICK=f'<pattern id="brick" width="64" height="64" patternUnits="userSpaceOnUse"><g fill="#21182c">{K.bricks}</g></pattern>'
def dpat(i,c,step): return K.pat(i,c,step)
# ---------- shared showdown logic
CORE=K.core.replace('/*CORE*/','').strip()
HANDS='''  hands() {
    return [
      { name: 'You', top: '4c Qd Qs', mid: '5c 6d 7s 8c 9d', bot: 'Ah Jh 8h 6h 3h', say: ['Pair of queens', 'Straight to 9', 'Ace flush'] },
      { name: 'Bia', top: '3d 3c Ad', mid: '5h 6s 7d 8s 9s', bot: 'Qh 9h 7h 4h 2h', say: ['Pair of 3s', 'Straight to 9', 'Queen flush'] },
      { name: 'Marina', top: 'As 9c 4s', mid: 'Js Jd 5s 5d Tc', bot: 'Kc Ks Kd 2s 2d', say: ['Ace high', 'Jacks and 5s', 'Kings full of 2s'] },
      { name: 'Teo', foul: true, top: 'Kh 8d 4d', mid: 'Ac Qc Jc 7c 2c', bot: 'Ts Th Td 6c 3s', say: ['King high', 'Ace flush', 'Three 10s'] }];
  }
  num(t, c, dk) { const q = this.NUM[t]; return { t, d: q[0], s: q[1], vb: '0 0 ' + q[2] + ' 8', w4: q[2] * 4, w8: q[2] * 8, c: c || '#ffd070', dk: dk || '#0c0812' }; }
  sg(n) { return n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; }
  mini(c) { const f = this.pc(c); return f; }
  pc(c) {
    const K = { s: '#2a2036', h: '#c42f3a', d: '#2562b8', c: '#1f7a4a' }, W = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
    return { up: true, back: false, r: this.RANK[c[0]], p: this.SUIT[c[1]], color: K[c[1]], aria: (c[0] === 'T' ? '10' : c[0]) + ' of ' + W[c[1]] };
  }
  calc() {
    const H = this.hands(), K = ['top', 'mid', 'bot'], me = H[0], E = (p, k) => this.ev(p[k].split(' '));
    H.forEach((p, i) => {
      p.bon = K.map((k) => p.foul ? 0 : this.roy(k, E(p, k)));
      p.win = K.map((k) => !i ? 0 : p.foul ? 1 : this.cmp(E(me, k), E(p, k)));
      const w = p.win.reduce((a, b) => a + b, 0); p.sweep = i && p.win.every((x) => x === 1) ? 3 : 0;
      p.rowsum = w; });
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    H.slice(1).forEach((p) => { p.net = sum(me.bon) - sum(p.bon); p.total = p.rowsum + p.sweep + p.net; });
    return { H, K, rowWin: K.map((k, i) => H.slice(1).reduce((a, p) => a + p.win[i], 0)), total: H.slice(1).reduce((a, p) => a + p.total, 0) };
  }
'''
def jsclass(start,vals,extra=''):
    return f'''class Component extends DCLogic {{
  constructor(p) {{
    super(p);
    this.NUM = {json.dumps(NUM,ensure_ascii=False)};
    this.RANK = {json.dumps(rank)};
    this.SUIT = {json.dumps(MS)};
    this.state = Object.assign({{ sel: null, drag: null, set: false, t: 72, sort: 'rank' }}, {start});
  }}
  {CORE}
{HANDS}{extra}{vals}
}}'''
BACK=BK['lattice'].svg(2)

def mini(w,h,pop=False):
    # small face-up card or back, all on 4px cells
    return f'''<div role="img" aria-label="{{{{ s.aria }}}}" style="position: relative; width: {w}px; height: {h}px">
<sc-if value="{{{{ s.up }}}}" hint-placeholder-val="{{{{ true }}}}"><div style="position: absolute; left: 4px; top: 4px; width: {w-8}px; height: {h-8}px; background: {CREAM}; box-shadow: {n(CREAM,'#c9a97c')}"></div><svg style="position: absolute; left: 4px; top: 4px; overflow: visible" width="24" height="28" viewBox="0 0 6 7" shape-rendering="crispEdges" aria-hidden="true"><path d="{{{{ s.r }}}}" fill="{{{{ s.color }}}}"></path></svg><svg style="position: absolute; right: 4px; bottom: 4px" width="28" height="28" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true"><path d="{{{{ s.p }}}}" fill="{{{{ s.color }}}}"></path></svg></sc-if>
<sc-if value="{{{{ s.back }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="position: absolute; left: 4px; top: 4px; width: {w-8}px; height: {h-8}px; background: #a63048; box-shadow: {n('#f6ead0','#c9a97c')}"></div><div style="position: absolute; left: {(w-38)//2}px; top: {(h-56)//2}px">{BACK}</div></sc-if>
</div>'''
SPARK=sprite(["..#..","..#..","##.##","..#..","..#.."],{'#':'#fff2c4'},4)
SPARK2=sprite([".#.","#.#",".#."],{'#':LIT},4)
BF={'F':"######|##....|##....|#####.|##....|##....|##....",'O':F['0'],'U':"##..##|##..##|##..##|##..##|##..##|##..##|.####.",'L':"##....|##....|##....|##....|##....|##....|######"}
def stamp(u=4,step=1):
    g=[]
    for i,ch in enumerate('FOUL'): g+=[(3+i*7+x,3+(3-i)*step+y) for x,y in cells(BF[ch].split('|'))]
    fw,fh=33,13+3*step
    ins=[(x,y) for x in range(1,fw-1) for y in range(1,fh-1)];bd=[(x,y) for x in range(fw) for y in range(fh) if (x in(0,fw-1))!=(y in(0,fh-1))]
    return f'<svg class="stamp" style="display: block" width="{fw*u}" height="{fh*u}" viewBox="0 0 {fw} {fh}" shape-rendering="crispEdges" role="img" aria-label="Foul"><path d="{path(ins)}" fill="#3a0f1c"></path><path d="{path(bd+g)}" fill="{CORAL}"></path></svg>'
LAMP=[".....##.....",".....##.....","...dddddd...","..dddddddd..",".dddddddddd.",".yyyyyyyyyy."]
# ================= SHOWDOWN
CX=[144,424,704,984];BY=[132,308,484];BH=172
def cone(w,h,u=4,top=12):
    # stepped light cone in 4px cells: solid core and dithered edge
    W,H=w//u,h//u;c1=[];c2=[]
    for y in range(H):
        half=top/2+(W/2-top/2)*(y/H)**.8
        for x in range(W):
            d=abs(x+.5-W/2)
            if d<half-3: c1.append((x,y))
            elif d<half and (x+y)%2==0: c2.append((x,y))
    return f'<path d="{path(c1)}" fill="#8f3a52"></path><path d="{path(c2)}" fill="#8f3a52"></path>'
CONE=f'<svg style="position: absolute; left: 0; top: 24px" width="272" height="144" viewBox="0 0 68 36" shape-rendering="crispEdges" aria-hidden="true">{cone(272,144)}</svg>'
LP=sprite(LAMP,{'#':'#5a2c1c','d':'#a35a2a','y':'#ffe9a8'},4)
bgS=f'''<svg style="position: absolute; left: 0; top: 0" width="1280" height="800" viewBox="0 0 1280 800" shape-rendering="crispEdges" aria-hidden="true"><defs>{BRICK}{dpat('dk','#3f1329',8)}{dpat('w1','#8a4a26',16)}</defs><rect width="1280" height="800" fill="#17101f"></rect><rect width="1280" height="800" fill="url(#brick)"></rect>
<path d="M16 116h1248v560h-1248z" fill="#5a2c1c"></path><path d="M12 120h1256v556h-1256z" fill="#a35a2a"></path><path d="M12 120h1256v556h-1256z" fill="url(#w1)"></path><path d="M12 676h1256v12h-1256z" fill="#5a2c1c"></path><path d="M16 688h1248v8h-1248z" fill="#0c0812"></path><path d="M20 124h1240v548h-1240z" fill="#2b0f1c"></path></svg>'''
plate=lambda i,nm:f'''<div style="position: absolute; left: {CX[i]+4}px; top: 16px; width: 264px; height: 80px; box-sizing: border-box; padding: 12px; background: {'#43305a' if i==0 else '#2a1f38'}; box-shadow: {n(GOLD if i==0 else '#8a6bb0','#4c3764' if i else '#a8661f')}; display: flex; align-items: center; gap: 12px"><div style="flex: none; box-shadow: {n(INK)}">{sized(PORT[nm],48)}</div><div style="flex: 1"><div style="font-size: 16px">{nm}</div><div style="font-size: 16px; color: {'#e3d6ea' if nm!='Teo' else '#ff9a7a'}">{{{{ note{i} }}}}</div></div>{numsvg(f'run{i}',4)}</div>'''
def rowmk():
    return f'''<sc-for list="{{{{ bands }}}}" as="b" hint-placeholder-count="3"><div style="position: relative; height: {BH}px; background: {{{{ b.bg }}}}; box-shadow: {{{{ b.edge }}}}">
<div style="position: absolute; left: 12px; top: 56px; width: 116px"><div style="font-size: 20px; line-height: 24px; color: {{{{ b.ink }}}}">{{{{ b.label }}}}</div><div style="margin-top: 8px">{numsvg('b.pts',4)}</div></div>
<sc-for list="{{{{ b.cols }}}}" as="p" hint-placeholder-count="4"><div style="position: absolute; left: {{{{ p.x }}}}; top: 0; width: 272px; height: {BH}px">
<sc-if value="{{{{ b.lit }}}}" hint-placeholder-val="{{{{ false }}}}">{CONE}<div style="position: absolute; left: 112px; top: 0">{LP}</div></sc-if>
<div style="position: absolute; left: 0; right: 0; top: 28px; display: flex; justify-content: center; gap: 4px; opacity: {{{{ b.op }}}}"><sc-for list="{{{{ p.cards }}}}" as="s" hint-placeholder-count="5">{mini(48,68)}</sc-for></div>
<sc-if value="{{{{ p.shown }}}}" hint-placeholder-val="{{{{ true }}}}"><div style="position: absolute; left: 0; right: 0; top: 104px; padding: 0 12px; text-align: {{{{ p.al }}}}; color: {{{{ b.ink }}}}">{{{{ p.say }}}}</div>
<div style="position: absolute; left: 0; right: 0; top: 132px; height: 32px; padding: 0 12px; display: flex; align-items: center; justify-content: {{{{ p.al }}}}; gap: 12px">{numsvg('p.pt',4,'class="pop"')}<sc-if value="{{{{ p.bonus }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="padding: 0 8px; height: 24px; line-height: 22px; background: {GOLD}; box-shadow: {n(GOLD,'#a8661f')}; color: {INK}">+{{{{ p.bonus }}}} bonus</div></sc-if></div></sc-if>
<sc-if value="{{{{ p.stamp }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="position: absolute; right: 4px; top: 84px">{stamp(4)}</div></sc-if>
<sc-if value="{{{{ p.spark }}}}" hint-placeholder-val="{{{{ false }}}}"><div class="tw" aria-hidden="true" style="position: absolute; left: 4px; top: 88px">{SPARK}</div><div class="tw2" aria-hidden="true" style="position: absolute; right: 8px; top: 28px">{SPARK2}</div></sc-if>
</div></sc-for></div></sc-for>'''
SBODY=f'''{bgS}
<div style="position: absolute; left: 24px; top: 32px; font-size: 16px; line-height: 24px; color: #e3d6ea">Round 4<br>of 10</div>
{''.join(plate(i,x) for i,x in enumerate(['You','Bia','Marina','Teo']))}
<div style="position: absolute; left: 20px; top: 128px; width: 1240px; display: flex; flex-direction: column; gap: 12px">{rowmk()}</div>
<div style="position: absolute; left: 32px; right: 32px; top: 708px; height: 80px; display: flex; align-items: center; justify-content: space-between">
<div style="display: flex; align-items: center; gap: 28px"><sc-if value="{{{{ showBig }}}}" hint-placeholder-val="{{{{ true }}}}">{numsvg('big',8,'class="pop"')}</sc-if><div><div style="font-size: 24px; line-height: 28px">{{{{ head }}}}</div><div style="margin-top: 4px; font-size: 16px; color: #e3d6ea">{{{{ sub }}}}</div></div></div>
<div style="display: flex; align-items: center; gap: 20px">{btn('Replay','replay','#3a2c4a','#241a30')}<sc-if value="{{{{ more }}}}" hint-placeholder-val="{{{{ true }}}}">{btn('{{ nextLabel }}','next',GOLD,'#a8661f',INK)}</sc-if><sc-if value="{{{{ done }}}}" hint-placeholder-val="{{{{ false }}}}"><a href="PixelScore.dc.html" style="display: block; height: 44px; line-height: 44px; padding: 0 20px; background: {GOLD}; box-shadow: {n(GOLD,'#a8661f')}; color: {INK}; text-decoration: none">Round score</a></sc-if></div></div>'''
SV='''  renderVals() {
    const q = this.calc(), st = this.state.step, H = q.H, L = ['Top', 'Middle', 'Bottom'], at = Math.min(st, 3) - 1, v = {}, X = ['124px', '404px', '684px', '964px'];
    const seen = (p) => p.win.slice(0, at + 1).reduce((a, b) => a + b, 0), done = st > 3;
    H.forEach((p, i) => { const k = i ? (done ? p.total : seen(p)) : (done ? q.total : q.rowWin.slice(0, at + 1).reduce((a, b) => a + b, 0));
      v['run' + i] = this.num(this.sg(k), i ? (k < 0 ? '#ff9a7a' : '#f6ead0') : '#ffd070'); v['note' + i] = !i ? (done ? 'Total' : 'Rows so far') : p.foul ? 'Fouled' : 'Your lead'; });
    v.bands = q.K.map((k, r) => { const open = r <= at, lit = r === at && !done;
      return { label: L[r], lit, op: lit || done ? 1 : open ? 0.72 : 0.62, bg: lit ? '#64203a' : open ? '#3f1329' : '#2f1020', ink: lit || done ? '#f6ead0' : '#d9b8c2', edge: lit ? '4px 0 0 #ffd070, -4px 0 0 #ffd070, 0 4px 0 #ffd070, 0 -4px 0 #ffd070' : 'none',
        pts: this.num(open ? this.sg(q.rowWin[r]) : '0', open ? (lit ? '#ffd070' : '#e0b070') : '#2f1020', open ? '#0c0812' : '#2f1020'),
        cols: H.map((p, i) => { const w = p.win[r];
          return { x: X[i], shown: open, say: p.say[r], stamp: !!p.foul && lit, al: p.foul && lit ? 'start' : 'center', spark: lit && !i, bonus: open ? p.bon[r] : 0,
            cards: p[k].split(' ').map((c) => open ? this.pc(c) : { up: false, back: true, aria: 'Face-down card' }),
            pt: i ? this.num(this.sg(w), w > 0 ? '#ffd070' : w < 0 ? '#ff9a7a' : '#e3d6ea') : this.num(this.sg(q.rowWin[r]), '#ffd070') }; }) }; });
    const net = H.slice(1).reduce((a, p) => a + p.net, 0), sw = H.slice(1).reduce((a, p) => a + p.sweep, 0), rows = q.rowWin.reduce((a, b) => a + b, 0);
    v.showBig = true; v.big = this.num(this.sg(done ? q.total : q.rowWin[at]));
    v.head = done ? 'You take the round' : L[at] + ' row'; v.sub = done ? 'Rows +' + rows + ', scoop +' + sw + ', bonus +' + net : ['Queens beat the table', 'You and Bia tie', 'Kings full beats your flush'][at];
    v.more = !done; v.done = done; v.nextLabel = ['Show middle', 'Show bottom', 'Add it up'][at];
    v.next = () => this.setState({ step: Math.min(4, st + 1) }); v.replay = () => this.setState({ step: 1 });
    return v;
  }'''
page('PixelShowdown','Pixel showdown',1280,800,SBODY,jsclass('{ step: 2 }',SV))
# ================= PHONE SHOWDOWN
pc=lambda:mini(60,64)
bgP=f'''<svg style="position: absolute; left: 0; top: 0" width="390" height="844" viewBox="0 0 390 844" shape-rendering="crispEdges" aria-hidden="true"><defs>{BRICK}</defs><rect width="390" height="844" fill="#17101f"></rect><rect width="390" height="844" fill="url(#brick)"></rect></svg>'''
def pcol(i,nm): return ''
PB=f'''{bgP}
<div style="position: absolute; left: 20px; right: 20px; top: 48px; display: flex; align-items: flex-start; justify-content: space-between"><div><div style="color: #e3d6ea">Round 4, showdown</div><div style="margin-top: 8px; font-size: 32px; line-height: 36px">{{{{ head }}}}</div></div><div style="display: flex; flex-direction: column; align-items: flex-end; gap: 6px"><div style="color: #e3d6ea">With bonus</div>{numsvg('big',4,'class="pop"')}</div></div>
<div style="position: absolute; left: 20px; right: 20px; top: 136px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px"><sc-for list="{{{{ tabs }}}}" as="t" hint-placeholder-count="3"><button onClick="{{{{ t.go }}}}" style="height: 44px; padding: 0; border: 0; border-radius: 0; background: {{{{ t.bg }}}}; box-shadow: {{{{ t.sh }}}}; color: {{{{ t.ink }}}}; font-size: 16px">{{{{ t.label }}}}</button></sc-for></div>
<div style="position: absolute; left: 16px; right: 16px; top: 196px; display: flex; flex-direction: column; gap: 14px">'''
for i,nm in enumerate(['You','Bia','Marina','Teo']):
    PB+=f'''<div style="position: relative; height: 126px; background: {'#64203a' if i==0 else '#2a1f38'}; box-shadow: {n(GOLD if i==0 else '#5b4478','#a8661f' if i==0 else '#3a2c4a')}">
<div style="position: absolute; left: 8px; top: 6px; box-shadow: {n(INK)}">{head(nm,48,44)}</div><div style="position: absolute; left: 68px; top: 6px"><div>{nm}</div><div style="color: {'#e6c6cc' if i==0 else '#e3d6ea'}">{{{{ p{i}.say }}}}</div></div>
<div style="position: absolute; right: 8px; top: 8px; height: 32px; display: flex; align-items: center; gap: 12px"><sc-if value="{{{{ p{i}.bonus }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="padding: 0 6px; height: 24px; line-height: 22px; background: {GOLD}; color: {INK}">+{{{{ p{i}.bonus }}}}</div></sc-if>{numsvg(f'p{i}.pt',4,'class="pop"')}</div>
<div style="position: absolute; left: 12px; top: 56px; display: flex; gap: 8px"><sc-for list="{{{{ p{i}.cards }}}}" as="s" hint-placeholder-count="5">{pc()}</sc-for></div>
{f'<div style="position: absolute; right: 72px; top: 4px">{stamp(3,0)}</div>' if nm=='Teo' else ''}
</div>'''
PB+=f'''</div><a href="PixelScore.dc.html" style="position: absolute; left: 20px; right: 20px; top: 764px; height: 44px; line-height: 44px; text-align: center; background: {GOLD}; box-shadow: {n(GOLD,'#a8661f')}; color: {INK}; font-size: 20px; text-decoration: none">Round score</a>'''
PV='''  renderVals() {
    const q = this.calc(), at = this.state.row, H = q.H, me = H[0], L = ['Top', 'Middle', 'Bottom'], v = { head: L[at] + ' row' }; let so = 0;
    H.slice(1).forEach((p) => { for (let r = 0; r <= at; r++) so += p.win[r] + me.bon[r] - p.bon[r]; if (at === 2) so += p.sweep; });
    v.big = this.num(this.sg(so));
    v.tabs = L.map((x, r) => { const on = r === at, c = on ? '#f6ead0' : '#3a2c4a', d = on ? '#c9a97c' : '#241a30'; return { label: x, bg: c, ink: on ? '#1c1226' : '#f6ead0', sh: '4px 0 0 ' + c + ', -4px 0 0 ' + c + ', 0 4px 0 ' + d + ', 0 -4px 0 ' + c, go: () => this.setState({ row: r }) }; });
    H.forEach((p, i) => { const w = i ? p.win[at] : q.rowWin[at];
      v['p' + i] = { say: p.say[at], bonus: p.bon[at], cards: p[q.K[at]].split(' ').map((c) => this.pc(c)), pt: this.num(this.sg(w), w > 0 ? '#ffd070' : w < 0 ? '#ff9a7a' : '#e3d6ea') }; });
    return v;
  }'''
page('PixelPhoneShowdown','Pixel showdown on a phone',390,844,PB,jsclass('{ row: 1 }',PV))
# ================= SCORE
def bottles():
    a=Art(104,34)
    def bot(x,w,h,c,d,l,neck=3):
        a.r(x,30-h,x+w-1,29,c).r(x+w-2,30-h,x+w-1,29,d).r(x+1,31-h,x+1,27,l)
        m=x+(w-neck)//2; a.r(m,30-h-6,m+neck-1,30-h-1,c).r(m,30-h-8,m+neck-1,30-h-7,'#c9a97c')
        a.r(x+1,30-h//2-2,x+w-2,30-h//2+2,'#d8c49a').r(x+2,30-h//2,x+w-3,30-h//2,'#8a6a4a')
    bot(4,8,16,'#5b2a3c','#3a1828','#8f4a60');bot(15,7,20,'#27524a','#16342f','#4a8478');bot(25,10,13,'#a8661f','#6e3f12','#e2a02e',4);bot(60,8,18,'#3f3560','#28213f','#6a5a98');bot(71,9,14,'#27524a','#16342f','#4a8478')
    for x in (40,48): a.r(x,22,x+5,29,'#4a4060').r(x+1,24,x+4,28,'#b8741c').px('#cdb9d8',(x,22),(x,23),(x,24))
    a.r(85,22,98,29,'#3a2c4a').r(85,24,98,24,'#5b4478').r(86,27,97,27,'#5b4478')
    a.r(0,30,103,31,'#7a4424').r(0,32,103,33,'#4a2417'); return a.svg(4)
SHELF=f'<div aria-hidden="true" style="position: absolute; left: 660px; top: 592px; opacity: .8">{bottles()}</div>'
def chips(cnt,cols,ghost=False):
    out='';W=18
    for i in range(cnt):
        y=(cnt-1-i)*2 if not ghost else i*2
        c,d,l=cols[i//5%len(cols)] if not ghost else ('#6e2434','#3a0f1c','#ff7a5c')
        off=[0,1,0,0,-1,0,1,0][(i*3+cnt)%8]
        x=1+off
        out+=f'<path d="M{x} {y}h16v1h-16z" fill="{c}"></path><path d="M{x} {y+1}h16v1h-16z" fill="{d}"></path>'
        a=[3,7,11] if i%2 else [2,6,10,13]
        out+='<path d="'+''.join(f'M{x+k} {y}h2v1h-2z' for k in a)+f'" fill="{l if ghost else CREAM}"></path>'
    return f'<svg style="display: block" width="{W*4}" height="{cnt*8}" viewBox="0 0 {W} {cnt*2}" shape-rendering="crispEdges" aria-hidden="true">{out}</svg>'
P4=[('You',54,'+40',[K.G,K.G,K.V]),('Marina',21,'−1',[K.V,K.B]),('Bia',3,'+8',[K.B]),('Teo',-78,'−47',[])]
LINE=404
cols=''
for i,(nm,t,d,c) in enumerate(P4):
    x=664+i*148;k=abs(t)//3;h=k*8 if t>0 else 0
    pw=96
    cols+=f'<div style="position: absolute; left: {x+18}px; top: {LINE-h-112}px; box-shadow: {n(INK)}">{sized(PORT[nm],pw)}</div>'
    if t>0: cols+=f'<div style="position: absolute; left: {x+30}px; top: {LINE-h}px">{chips(k,c)}</div>'
    else: cols+=f'<div style="position: absolute; left: {x+30}px; top: {LINE+24}px">{chips(k,c,True)}</div>'
    ty=LINE+36 if t>0 else LINE+24+k*8+12
    if t<0: ty=LINE+24+k*8+12
    cols+=f'<div style="position: absolute; left: {x}px; top: {ty}px; width: 132px; display: flex; flex-direction: column; align-items: center; gap: 6px"><div style="font-size: 16px; color: #e3d6ea">{nm}</div>{word(("+" if t>0 else "−")+str(abs(t)),4 if i else 4,LIT if t>0 else CORAL)}<div style="font-size: 16px; color: #c9b4d6">{d} round</div></div>'
bgC=f'''<svg style="position: absolute; left: 0; top: 0" width="1280" height="800" viewBox="0 0 1280 800" shape-rendering="crispEdges" aria-hidden="true"><defs>{BRICK}{dpat('w1','#8a4a26',16)}{dpat('dk','#4a1730',8)}</defs><rect width="1280" height="800" fill="#17101f"></rect><rect width="1280" height="800" fill="url(#brick)"></rect>
<path d="M640 0h608v404h-608z" fill="#2b0f1c" opacity=".0"></path>
<path d="{path([(x,y) for y in range(0,101) for x in range(150,312) if abs(x+.5-186)<10+y*.23 and (x+y)%2==0 ]).replace('M','M')}" transform="scale(4)" fill="#4a2c44"></path>
<path d="M644 {LINE}h612v12h-612z" fill="#a35a2a"></path><path d="M644 {LINE}h612v12h-612z" fill="url(#w1)"></path><path d="M644 {LINE+12}h612v8h-612z" fill="#5a2c1c"></path><path d="M664 {LINE+20}h572v4h-572z" fill="#0c0812"></path></svg>'''
opp=''
for nm,a,t in [('Teo','Fouled +6, bonus +15','+21'),('Marina','Rows +1, bonus +9','+10'),('Bia','Rows +2, bonus +7','+9')]:
    opp+=f'<div style="display: flex; align-items: center; gap: 16px; height: 84px; padding: 0 16px; background: #2a1f38; box-shadow: {n("#5b4478","#3a2c4a")}"><div style="flex: none; box-shadow: {n(INK)}">{sized(PORT[nm],48)}</div><div style="flex: 1"><div style="font-size: 20px; line-height: 24px">{nm}</div><div style="font-size: 16px; color: #e3d6ea">{a}</div></div>{word(t,4,LIT)}</div>'
CB=f'''{bgC}
<div style="position: absolute; left: 48px; top: 44px; width: 540px"><div style="font-size: 16px; color: #e3d6ea">Round 4 of 10</div><h1 style="margin: 12px 0 0">{word('ROUND WON',8,CREAM,'#5a2338')}</h1>
<div class="pop" style="margin-top: 28px">{word('+40',16,LIT,'#a8661f')}</div></div>
<div class="tw" aria-hidden="true" style="position: absolute; left: 392px; top: 160px">{SPARK}</div><div class="tw2" aria-hidden="true" style="position: absolute; left: 440px; top: 232px">{SPARK}</div><div class="tw2" aria-hidden="true" style="position: absolute; left: 404px; top: 268px">{SPARK2}</div>
<div style="position: absolute; left: 52px; top: 336px; width: 532px; display: flex; flex-direction: column; gap: 20px">{opp}</div>
<div style="position: absolute; left: 640px; top: 44px; width: 612px; display: flex; justify-content: flex-end; color: #e3d6ea">Match so far. One chip is 3 points</div>
{cols}{SHELF}
<div style="position: absolute; left: 52px; top: 716px; width: 532px; display: flex; align-items: center; justify-content: space-between"><a href="PixelShowdown.dc.html" style="padding: 12px 0">See the hands</a>{btn('Ready for round 5','go',GOLD,'#a8661f',INK)}</div>'''
page('PixelScore','Pixel round score',1280,800,CB,'''class Component extends DCLogic {
  constructor(p) { super(p); this.state = {}; }
  renderVals() { return { go: () => {} }; }
}''')

# ================= shelf of bottles for the score

# ================= SOLO
SX=316
cellsT=lambda x0,y0,x1,y1,rad:rr(x0,y0,x1,y1,rad)
feltS=cellsT(352,88,1224,544,176);lineS=cellsT(368,96,1208,536,168);lsS=set(lineS)
edgeS=[c for c in lineS if any((c[0]+a,c[1]+b) not in lsS for a,b in((1,0),(-1,0),(0,1),(0,-1)))]
def tri(cx,y0,y1,a,b): return [(x,y) for y in range(y0,y1) for x in range(160) if abs(x+.5-cx)<a+(b-a)*(y-y0)/(y1-y0)]
glow1=set(ell(788,316,392,206));glow2=set(ell(788,316,296,152))
bgO=f"""<svg style="position: absolute; left: 0; top: 0" width="1280" height="800" viewBox="0 0 1280 800" shape-rendering="crispEdges" aria-hidden="true"><defs>{BRICK}{dpat('d1','#743048',8)}{dpat('d2','#743048',16)}{dpat('dk','#43152b',8)}{dpat('w1','#7a4022',16)}</defs>
<rect width="1280" height="800" fill="#120c19"></rect><rect width="1280" height="800" fill="url(#brick)" opacity=".8"></rect>
{shape(cellsT(320,72,1256,592,200),'#0a060f')}{shape(cellsT(320,56,1256,576,200),'#4d2518')}{shape(cellsT(320,56,1256,560,200),'#8c4c24')}<path d="{pathpx(cellsT(320,56,1256,560,200))}" fill="url(#w1)"></path>{shape(cellsT(344,80,1232,552,184),'#32101c')}{shape(feltS,'#561b32')}
<path d="{pathpx([c for c in feltS if c not in glow1])}" fill="url(#dk)"></path><path d="{pathpx([c for c in feltS if c in glow1])}" fill="url(#d2)"></path><path d="{pathpx([c for c in feltS if c in glow2])}" fill="url(#d1)"></path>{shape(edgeS,'#97485a')}</svg>"""
def pendant():
    a=Art(48,14);a.r(23,0,24,3,'#5a2c1c').p([(20,4),(27,4),(38,11),(9,11)],'#a35a2a').p([(27,4),(38,11),(30,11)],'#6e3519').r(9,11,38,11,'#ffd97a').r(18,12,29,12,'#fff2c4');return a.svg(4)
def cat():
    a=Art(36,16);B,D,L='#c9742c','#8a4a1a','#efa85c'
    a.e(4,3,31,15,B).r(4,12,31,15,B)
    a.shade(B,D,lambda x,y:x>24 and y>6 or y>13)
    for x in (13,17,21): a.r(x,3,x+1,6,D)
    a.e(0,6,12,15,B).p([(1,8),(1,4),(4,7)],B).p([(8,7),(11,4),(11,8)],B).px(L,(4,8),(5,8),(6,8),(7,8))
    a.r(3,11,4,11,'#2a1410').r(8,11,9,11,'#2a1410').px('#e88f70',(6,12)).px(L,(5,13),(6,13),(7,13))
    a.r(8,14,30,15,D).r(8,14,14,15,L); return a.svg(4)
def mug():
    a=Art(13,12);a.r(0,2,8,11,'#2f8f8a').r(7,2,8,11,'#1c5c5c').r(1,3,1,9,'#54b8ae').r(0,2,8,2,'#3a2014').r(9,4,11,4,'#2f8f8a').r(11,5,11,8,'#2f8f8a').r(9,9,11,9,'#1c5c5c');return a.svg(4)
STEAM=sprite(["..#..","..#..",".#...",".#...","..#..","...#.","...#.","..#.."],{'#':'#8a7a9a'},4)
SHELFW=f'<svg style="display: block" width="272" height="20" viewBox="0 0 68 5" shape-rendering="crispEdges" aria-hidden="true"><path d="M0 0h68v2h-68z" fill="#8c4c24"></path><path d="M0 2h68v1h-68z" fill="#4d2518"></path><path d="M6 3h4v2h-4zM58 3h4v2h-4z" fill="#4d2518"></path></svg>'
CH='#e9efe2'
board=f"""<div style="position: absolute; left: 28px; top: 28px; width: 264px; height: 372px; box-sizing: border-box; padding: 20px 16px; background: #1d2b2a; box-shadow: 0 0 0 4px #101918, 12px 0 0 0 #8c4c24, -12px 0 0 0 #8c4c24, 0 12px 0 0 #6a3619, 0 -12px 0 0 #a35a2a, 0 20px 0 0 #0a060f; color: {CH}">
<div style="display: flex; justify-content: space-between; align-items: flex-end"><div><div style="color: #a9c0b4">This run</div><div style="margin-top: 8px">{numsvg('run',8)}</div></div><div style="text-align: right; color: #a9c0b4">Hand<br>{{{{ at }}}} of 10</div></div>
<div style="margin-top: 16px; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px"><sc-for list="{{{{ hands }}}}" as="h" hint-placeholder-count="10"><div style="height: 40px; line-height: 40px; text-align: center; color: {{{{ h.ink }}}}; box-shadow: inset 0 0 0 2px {{{{ h.line }}}}">{{{{ h.t }}}}</div></sc-for></div>
<div style="margin: 20px 0 16px; height: 4px; background: repeating-linear-gradient(90deg, #6f867c 0 12px, transparent 12px 16px)"></div>
<div style="display: flex; flex-direction: column; gap: 12px"><div style="display: flex; align-items: center; justify-content: space-between"><span>Best hand</span>{numsvg('best',4)}</div><div style="display: flex; align-items: center; justify-content: space-between"><span>Best run</span>{word('84',4,LIT,None)}</div></div></div>"""
OB=f"""{bgO}
<div aria-hidden="true" style="position: absolute; left: 692px; top: 0; z-index: 2">{pendant()}</div>
{board}
<div aria-hidden="true" style="position: absolute; left: 24px; top: 556px">{SHELFW}</div><div aria-hidden="true" style="position: absolute; left: 40px; top: 492px">{cat()}</div><div aria-hidden="true" style="position: absolute; left: 224px; top: 508px">{mug()}</div><div class="tw" aria-hidden="true" style="position: absolute; left: 232px; top: 472px">{STEAM}</div>
<div style="position: absolute; right: 24px; top: 16px">{btn('Points guide','noop','#3a2c4a','#241a30')}</div>
<div style="position: absolute; left: 400px; top: 124px; width: 820px; display: flex; flex-direction: column; gap: 12px"><sc-for list="{{{{ rows }}}}" as="r" hint-placeholder-count="3"><div style="display: grid; grid-template-columns: 142px 452px 190px; gap: 20px; align-items: center"><div style="text-align: right; font-size: 24px; line-height: 28px">{{{{ r.label }}}}</div><div style="display: flex; justify-content: center; gap: 8px"><sc-for list="{{{{ r.slots }}}}" as="s" hint-placeholder-count="5"><div data-slot="{{{{ s.id }}}}" style="position: relative; width: 84px; height: 120px"><sc-if value="{{{{ s.empty }}}}" hint-placeholder-val="{{{{ false }}}}"><button aria-label="{{{{ s.aria }}}}" onClick="{{{{ s.tap }}}}" style="position: absolute; left: 4px; top: 4px; width: 76px; height: 112px; padding: 0; border: 0; border-radius: 0; background: #3c1224; box-shadow: {{{{ s.well }}}}"></button></sc-if><sc-if value="{{{{ s.has }}}}" hint-placeholder-val="{{{{ true }}}}">{K.card()}</sc-if></div></sc-for></div>
<sc-if value="{{{{ r.shown }}}}" hint-placeholder-val="{{{{ false }}}}"><div><div>{{{{ r.name }}}}</div><div style="margin-top: 8px">{numsvg('r.pt',4,'class="pop"')}</div></div></sc-if></div></sc-for></div>
<div style="position: absolute; left: 32px; right: 32px; top: 596px; height: 44px; display: flex; align-items: center; justify-content: space-between"><div style="display: flex; align-items: center; gap: 16px">{btn('Sort by rank','sortRank','{{ rankBg }}','#241a30')}{btn('Sort by suit','sortSuit','{{ suitBg }}','#241a30')}{btn('Clear table','clear','#17101f','#4c3764')}</div><div style="display: flex; align-items: center; gap: 20px"><div style="color: #e3d6ea">{{{{ hint }}}}</div><div style="display: flex; align-items: center; gap: 12px; padding: 0 12px; height: 44px; background: #0c0812; box-shadow: {n('#4c3764')}">{K.hour}<div style="width: 112px; text-align: center; font-size: 40px; line-height: 44px; color: {{{{ clockColor }}}}">{{{{ clock }}}}</div></div>
<button onClick="{{{{ setHand }}}}" disabled="{{{{ cannotSet }}}}" style="width: 168px; height: 44px; border: 0; border-radius: 0; background: {{{{ setBg }}}}; box-shadow: 4px 0 0 {{{{ setBg }}}}, -4px 0 0 {{{{ setBg }}}}, 0 -4px 0 {{{{ setBg }}}}, 0 4px 0 {{{{ setDk }}}}; color: {{{{ setInk }}}}; font-size: 16px">{{{{ setLabel }}}}</button></div></div>
<div data-slot="tray" style="position: absolute; left: 32px; top: 656px; width: 1216px; height: 132px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 8px; background: #1c1428; box-shadow: {n('#3f2f55')}"><sc-if value="{{{{ trayEmpty }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="text-align: center"><div style="font-size: 24px; line-height: 28px">{{{{ trayTitle }}}}</div><div style="margin-top: 6px; color: #e3d6ea">{{{{ trayText }}}}</div></div></sc-if><sc-for list="{{{{ tray }}}}" as="s" hint-placeholder-count="5"><div data-slot="{{{{ s.id }}}}" style="position: relative; width: 84px; height: 120px">{K.card()}</div></sc-for></div>"""
cls=K.html[K.html.index('class Component'):K.html.rindex('</script>')].rstrip()
def cs(a,b):
    global cls
    assert re.search(a,cls,re.S),a; cls=re.sub(a,lambda m:b,cls,count=1,flags=re.S)
cs(r"start\(\) \{[^\n]*","start() { return this.deal('', 'Ts Th Td', 'Ks Kh Kd Qs Qd'); }")
cs(r"mine\(\) \{[^\n]*","mine() { return 'Ks Kh Kd Qs Qd Ts Th Td 7h 7c 4s 4c 2c'.split(' '); }")
cls=cls[:cls.rindex('  renderVals()')]
JS0="""  num(t, c, dk) { const q = this.NUM[t]; return { t, d: q[0], s: q[1], vb: '0 0 ' + q[2] + ' 8', w4: q[2] * 4, w8: q[2] * 8, c, dk: dk || 'none' }; }
  renderVals() {
    const s = this.state; s.reveal = !!s.set;
    const v = this.common(), won = v.rows.reduce((a, r) => a + r.bonus, 0), done = [6, 14, 0].concat(s.set ? [won] : []);
    v.rows.forEach((r) => { r.pt = this.num('+' + r.bonus, r.bonus ? '#ffd070' : '#cdb9d8', '#0c0812'); });
    v.hands = []; for (let i = 0; i < 10; i++) { const now = i === 3; v.hands.push({ t: i < done.length ? String(done[i]) : '', ink: now ? '#ffd070' : '#e9efe2', line: now ? '#ffd070' : i < 3 ? '#6f867c' : '#3a4d49' }); }
    v.at = 4; v.run = this.num(String(done.reduce((a, b) => a + b, 0)), '#e9efe2'); v.best = this.num(String(Math.max(16, s.set ? won : 0)), '#ffd070');
    v.setLabel = s.set ? 'Deal again' : 'Set hand'; if (s.set) { v.setBg = '#f2b63c'; v.setDk = '#a8661f'; v.setInk = '#1c1226'; }
    v.hint = s.set ? '' : s.sel ? 'Tap where it goes' : v.left ? v.left + ' cards left' : '';
    v.trayTitle = !s.set ? 'All 13 cards are down' : v.foul ? 'Fouled, no points' : won > 16 ? 'New best hand' : won + ' points'; v.trayText = !s.set ? 'Drag or tap two cards to swap them' : 'The board is updated';
    const old = v.setHand; v.setHand = s.set ? () => this.setState(Object.assign({ set: false, sel: null, t: 90 }, this.deal('', '', ''))) : old;
    v.noop = () => {}; return v;
  }
}"""
NS={**NUM,**{str(i):[path(gcells(str(i))[0]),path([(a,b+1) for a,b in gcells(str(i))[0]]),gcells(str(i))[1]] for i in range(0,130)},**{'+'+str(i):[path(gcells('+'+str(i))[0]),path([(a,b+1) for a,b in gcells('+'+str(i))[0]]),gcells('+'+str(i))[1]] for i in range(0,51)}}
NS={k:v for k,v in NS.items() if '−' not in k}
JS0=JS0.replace("  num(t","  get NUM() { return "+json.dumps(NS)+"; }\n  num(t",1)
page('PixelSolo','Pixel solo',1280,800,OB,cls+JS0)
