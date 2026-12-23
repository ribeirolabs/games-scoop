from scoopkit import *
# two copies of each animation so that Replay can start it again
def kf():
    o=''
    for v in '01':
        o+=f'''
@keyframes slam{v}{{0%{{opacity:0;transform:translateY(-72px)}}30%{{opacity:1;transform:translateY(-32px)}}60%{{opacity:1;transform:translateY(12px)}}100%{{opacity:1;transform:translateY(0)}}}}
@keyframes show{v}{{0%{{opacity:0}}100%{{opacity:1}}}}
@keyframes leap{v}{{0%{{opacity:0;transform:translate(192px,160px)}}10%{{opacity:1}}60%{{transform:translate(48px,-24px)}}100%{{opacity:1;transform:translate(0,0)}}}}
@keyframes jolt{v}{{0%,100%{{transform:translateY(0)}}35%{{transform:translateY(-16px)}}70%{{transform:translateY(4px)}}}}
.g{v} .r1{{animation:show{v} .1s steps(1,end) .15s both}}.g{v} .r2{{animation:show{v} .1s steps(1,end) .4s both}}.g{v} .r3{{animation:show{v} .1s steps(1,end) .65s both}}
.g{v} .slam{{animation:slam{v} .3s steps(5,end) .95s both}}.g{v} .jolt{{animation:jolt{v} .35s steps(4,end) 1.15s both}}.g{v} .jolt2{{animation:jolt{v} .35s steps(4,end) 1.25s both}}.g{v} .jolt3{{animation:jolt{v} .35s steps(4,end) 1.35s both}}
.g{v} .leap{{animation:leap{v} .7s steps(9,end) 1.3s both}}.g{v} .end{{animation:show{v} .1s steps(1,end) 1.7s both}}'''
    return '<style>'+o+'\n@media (prefers-reduced-motion:reduce){.r1,.r2,.r3,.slam,.jolt,.jolt2,.jolt3,.leap,.end{animation:none !important}}\n</style>'
CLS='''class Component extends DCLogic {
  constructor(p) { super(p); this.state = { n: 0 }; }
  renderVals() { return { go: 'g' + this.state.n % 2, again: () => this.setState({ n: this.state.n + 1 }) }; }
}'''
def out(name,title,w,h,b,t=('Scoop!',)):
    simple(name,title,w,h,'<div class="{{ go }}" style="position: absolute; inset: 0; overflow: hidden">'+b+'</div>',CLS,t)
    for d in ('raw','project'):
        p=f'{d}/{name}.dc.html';s=ro(p).read();i=s.index('</helmet>');ro(p,'w').write(s[:i]+kf()+'\n'+s[i:])
ME=[['Ks','Kd','5c'],['8c','8h','8d','Js','2h'],['Qh','Th','7h','4h','3h']]
MA=[['As','9c','4s'],['Jd','Jc','6s','3c','2d'],['9s','8s','7s','6d','5d']]
fan=lambda cs,u:'<div style="display: flex; gap: 4px">'+''.join(cardstatic(c,u,2) for c in cs)+'</div>'
dim='opacity: .42'
again=lambda w='150px',h=56:button('Replay','again','#3a2c4a','#241a30',CREAM,h,w,20)
fr=lambda h,g=True:f'<div style="box-shadow: {n(GOLD,GOLDD) if g else n("#5b4478","#3a2c4a")}">{h}</div>'
def title(size,top,c=LIT,sh='#3a1220',d=8): return f'<h1 class="slam" style="position: absolute; left: 0; right: 0; top: {top}px; margin: 0; text-align: center; font-size: {size}px; line-height: {size}px; color: {c}; text-shadow: 0 {d}px 0 {sh}">Scoop!</h1>'
band=lambda w,y0,y1,c,e='#a35a2a',e2='#5a2c1c',t=16:rect(0,y0,w,y1,c)+rect(0,y0-t,w,y0,e)+rect(0,y1,w,y1+t,e)+rect(0,y1+t,w,y1+t+8,e2)
# ---------- one player, computer
b=svg(1280,800,rect(0,0,1280,800,NIGHT)+band(1280,64,372,FELT))
b+=at(92,120,fr(bust('You',7)))+at(1020,140,fr(shock('Marina',7),False),'jolt')
b+=title(300,72)
rows=''
for i,(l,m,o) in enumerate(zip(('Top','Middle','Bottom'),ME,MA)):
    y=432+i*76
    rows+=f'<div class="r{i+1}" style="position: absolute; left: 0; top: {y}px; width: 1280px; height: 64px"><div style="position: absolute; right: 760px; top: 0">{fan(m,1)}</div><div style="position: absolute; left: 540px; width: 200px; top: 0; height: 60px; display: flex; align-items: center; justify-content: center; gap: 14px"><span style="font-size: 20px; color: {LILAC}">{l}</span><span style="font-size: 32px; color: {LIT}">+1</span></div><div style="position: absolute; left: 760px; top: 0; {dim}">{fan(o,1)}</div></div>'
b+=rows
b+=f'<div class="end" style="position: absolute; left: 64px; right: 64px; bottom: 32px; display: flex; align-items: center; gap: 24px">{word("+6",9,LIT)}<div style="flex: 1"><div style="font-size: 24px">All three rows from Marina</div><div style="margin-top: 4px; font-size: 16px; color: {LILAC}">3 for the rows, 3 more for the scoop</div></div>{again()}{link("Next round","PixelTable",h=56,w="240px")}</div>'
out('PixelScoop','Scoop, one player',1280,800,b)
# ---------- the whole table, computer
b=svg(1280,800,rect(0,0,1280,800,NIGHT)+band(1280,232,572,GOLD,'#ffe1a0',GOLDD))
for i,(nm,c) in enumerate((('Marina','jolt'),('Teo','jolt2'),('Bia','jolt3'))):
    b+=at(336+i*224,(28,28,28)[i],shock(nm,7),c,f'box-shadow: {n("#8a6aa6","#4c3764")}')
b+=title(360,220,INK,'#c98a1e',8).replace('left: 0; right: 0','left: 60px; right: 172px')
b+=at(48,344,seal(4),'slam')
b+=at(1032,392,leap(5),'leap')
b+=f'<div class="end" style="position: absolute; left: 64px; right: 64px; bottom: 56px; display: flex; align-items: center; gap: 28px">{word("+18",11,LIT)}<div style="flex: 1"><div style="font-size: 24px">The whole table</div><div style="margin-top: 4px; font-size: 16px; color: {LILAC}">Every row from everyone, 6 points each</div></div>{again()}{link("Next round","PixelTable",h=56,w="240px")}</div>'
out('PixelScoopTable','Scoop, the whole table',1280,800,b)
# ---------- phones
b=svg(390,844,rect(0,0,390,844,NIGHT)+band(390,64,356,FELT,t=12))
b+=at(44,92,fr(bust('You',4)))+at(250,104,fr(shock('Marina',4),False),'jolt')
b+=title(150,206,d=4)
for i,(l,m,o) in enumerate(zip(('Top','Middle','Bottom'),ME,MA)):
    y=404+i*76
    b+=f'<div class="r{i+1}" style="position: absolute; left: 0; top: {y}px; width: 390px; height: 60px"><div style="position: absolute; left: 22px; top: 0">{fan(m,1)}</div><div style="position: absolute; right: 22px; top: 6px; height: 52px; display: flex; align-items: center; gap: 14px"><span style="font-size: 20px; color: {LILAC}">{l}</span><span style="font-size: 32px; color: {LIT}">+1</span></div></div>'
b+=f'<div class="end" style="position: absolute; left: 22px; right: 22px; top: 648px; display: flex; align-items: center; gap: 18px">{word("+6",8,LIT)}<div><div style="font-size: 20px">All three rows</div><div style="margin-top: 4px; font-size: 14px; line-height: 20px; color: {LILAC}">3 for the rows, 3 for the scoop</div></div></div>'
b+=f'<div class="end" style="position: absolute; left: 22px; right: 22px; bottom: 34px; display: flex; gap: 16px">{again("116px")}<div style="flex: 1">{link("Next round","PixelPhone",h=56)}</div></div>'
out('PixelScoopPhone','Scoop, one player, phone',390,844,b)
b=svg(390,844,rect(0,0,390,844,NIGHT)+band(390,240,560,GOLD,'#ffe1a0',GOLDD,12))
for i,(nm,c) in enumerate((('Marina','jolt'),('Teo','jolt2'),('Bia','jolt3'))): b+=at(26+i*121,96,shock(nm,4),c,f'box-shadow: {n("#8a6aa6","#4c3764")}')
b+=title(146,268,INK,'#c98a1e',4)
b+=at(26,432,seal(3),'slam')+at(180,420,leap(4),'leap')
b+=f'<div class="end" style="position: absolute; left: 22px; right: 22px; top: 632px; display: flex; align-items: center; gap: 18px">{word("+18",8,LIT)}<div><div style="font-size: 24px">The whole table</div><div style="margin-top: 4px; font-size: 16px; color: {LILAC}">6 points from each player</div></div></div>'
b+=f'<div class="end" style="position: absolute; left: 22px; right: 22px; bottom: 34px; display: flex; gap: 16px">{again("116px")}<div style="flex: 1">{link("Next round","PixelPhone",h=56)}</div></div>'
out('PixelScoopTablePhone','Scoop, the whole table, phone',390,844,b)
