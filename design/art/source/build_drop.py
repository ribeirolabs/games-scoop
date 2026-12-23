"""What happens when someone loses signal: three moments, computer and phone."""
from scoopkit import *
from scoopkit import A
from PIL import ImageDraw
import random
def ghost(nm,u):
    """The portrait with the signal gone: greyed, with torn lines."""
    s=A.BUST[nm].im.convert('RGBA');a=Art(24,28);o=a.im.load();p=s.load();rnd=random.Random(5)
    shift={y:rnd.choice((-3,-2,2,3)) for y in (4,5,11,17,18,24)}
    for y in range(28):
        for x in range(24):
            q=p[(x-shift.get(y,0))%24,y]
            if q[3]==0: continue
            l=int(.3*q[0]+.59*q[1]+.11*q[2]);k=.62;o[x,y]=(int(l*k+26),int(l*k+18),int(l*k+40),255)
    return a.svg(u)
def bars(u=3,on=0,c='#ff9a7a',off='#4c3764'):
    """Signal bars with a cross."""
    a=Art(17,12)
    for i in range(4): a.r(i*3,11-(i+1)*2,i*3+1,10,c if i<on else off)
    if on<4:
        for i in range(5): a.px(c,(12+i,i),(16-i,i))
    return a.svg(u)
CORAL='#ff9a7a'
def base(src,name,title,over,extra=''):
    if 'Offline' in name: over='<div style="position: absolute; inset: 0; z-index: 60">'+over+'</div>'
    for d in ('raw','project'):
        s=ro(f'project/{src}.dc.html').read();i=s.index('</x-dc>');j=s.rindex('</div>',0,i);s=s[:j]+over+s[j:]
        s=re.sub(r'<title>.*?</title>',f'<title>{title}</title>',s,1)
        k=s.index('</helmet>');s=s[:k]+extra+s[k:]
        ro(f'{d}/{name}.dc.html','w').write(s)
CSS='''<style>
@keyframes blip{0%,49%{opacity:1}50%,100%{opacity:.25}}
.blip{animation:blip 1.2s steps(1) infinite}
.b2{animation-delay:.2s}.b3{animation-delay:.4s}
#back{position:absolute;opacity:0;pointer-events:none}
.on{display:none}#back:checked~.on{display:block}#back:checked~.off{display:none}
@media (prefers-reduced-motion:reduce){.blip{animation:none}}
</style>'''
dots='<span aria-hidden="true" style="display: inline-flex; gap: 6px; margin-left: 10px">'+''.join(f'<span class="blip b{i+1}" style="width: 8px; height: 8px; background: {LIT}"></span>' for i in range(3))+'</span>'
ab=lambda x,y,w,h,s,b,cls='':f'<div class="{cls}" style="position: absolute; left: {x}px; top: {y}px; width: {w}px; height: {h}px; box-sizing: border-box; {s}">{b}</div>'
# ---------- 1. a friend loses signal (tap the seat and he is back)
def seat(x,y,w,h,u,fs,back):
    c=LIT if back else CORAL;rim=(GOLD,GOLDD) if back else ('#6a5078','#3a2c4a')
    im=bust('Teo',u) if back else ghost('Teo',u)
    return ab(x,y,w,h,f'background: {"#2a1f38" if back else "#1c1426"}; box-shadow: {n(*rim)}',
      f'<div style="position: absolute; left: 8px; top: 8px">{im}</div><div style="position: absolute; left: {24*u+18}px; top: 12px; font-size: {fs}px; color: {CREAM if back else LILAC}">Teo</div><div style="position: absolute; left: {24*u+18}px; top: {12+fs+8}px">{bars(3 if u>3 else 2,4 if back else 0,c)}</div><div style="position: absolute; left: 8px; right: 8px; bottom: 10px; font-size: {fs+6}px; color: {c}; white-space: nowrap">{"Back" if back else "0:48"}</div>','on' if back else 'off')
def strip(x,y,w,h,t,sub,c,cls,fs): return ab(x,y,w,h,f'background: {NIGHT}',f'<div style="height: 100%; display: flex; align-items: center; justify-content: center; gap: 12px; font-size: {fs}px; white-space: nowrap"><span style="color: {c}">{t}</span><span style="color: {LILAC}">{sub}</span></div>',cls)
hit=lambda x,y,w,h:f'<label for="back" aria-label="Teo comes back" style="position: absolute; left: {x}px; top: {y}px; width: {w}px; height: {h}px"></label>'
chk='<input type="checkbox" id="back" aria-label="Teo is back">'
base('PixelTable','PixelDrop','A friend loses signal',chk+seat(1056,196,208,180,4,28,False)+seat(1056,196,208,180,4,28,True)
  +strip(560,592,316,56,'Teo lost signal','Seat held',CORAL,'off',24)+strip(560,592,316,56,'Teo is back','',LIT,'on',24)+hit(1056,196,208,180),CSS)
base('PixelPhone','PixelDropPhone','A friend loses signal, phone',chk+seat(264,52,112,114,2,18,False)+seat(264,52,112,114,2,18,True)
  +strip(0,594,390,40,'Teo lost signal','Seat held for 0:48',CORAL,'off',20)+strip(0,594,390,40,'Teo is back','',LIT,'on',20)+hit(264,52,112,114),CSS)
# ---------- 2. you lose signal
def offline(w,h,y0,y1,big,fs,bw):
    v=rect(0,0,w,h,NIGHT).replace('fill=','fill-opacity=".72" fill=')+rect(0,y0,w,y1,'#1a1024')+rect(0,y0-8,w,y0,'#5b4478')+rect(0,y1,w,y1+8,'#5b4478')+rect(0,y1+8,w,y1+14,'#3a2c4a')
    return svg(w,h,v)+f'<div role="alert" style="position: absolute; left: 22px; right: 22px; top: {y0}px; height: {y1-y0}px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; text-align: center">{bars(5)}<div style="font-family: \'Jacquard 24\', serif; font-size: {big}px; line-height: 1; color: {CREAM}">You lost signal</div><div style="font-size: {fs}px; line-height: 1.3; color: {LILAC}">Your cards are safe and your seat is held for <span style="color: {LIT}">0:48</span></div><div style="display: flex; align-items: center; font-size: {fs}px; color: {LIT}">Trying again{dots}</div><div style="display: flex; gap: 20px; margin-top: 6px">{button("Leave","","#3a2c4a","#241a30",CREAM,52,bw[0],20)}{button("Try now","",GOLD,GOLDD,INK,52,bw[1],20)}</div></div>'
base('PixelTable','PixelOffline','You lose signal',offline(1280,800,196,556,72,24,('160px','240px')),CSS)
base('PixelPhone','PixelOfflinePhone','You lose signal, phone',offline(390,844,214,590,50,20,('112px','190px')),CSS)
# ---------- 3. someone is gone for good: the host decides, between rounds
CH='''class Component extends DCLogic {
  constructor(p) { super(p); this.state = { k: 0 }; }
  renderVals() { const o = {}; [0, 1, 2].forEach(i => { const on = this.state.k === i; o['r' + i] = on ? '#f2b63c' : '#5b4478'; o['d' + i] = on ? '#a8661f' : '#3a2c4a'; o['b' + i] = on ? '#3a1f38' : '#2a1f38'; o['m' + i] = on ? '#ffd070' : 'transparent'; o['p' + i] = () => this.setState({ k: i }); });
    o.go = ['Play on with three', 'Deal the computer in', 'End the match'][this.state.k]; return o; }
}'''
OPT=(('Play on with three','Teo’s points stay as they are.'),('The computer takes the seat','It plays for Teo until the end.'),('End the match here','The standings now are final.'))
def left(w,h,x,cw,y,big,fs,sm,u,ln,bh,go):
    b=svg(w,h,rect(0,0,w,h,NIGHT))
    b+=f'<div style="position: absolute; left: {x}px; top: {y}px; width: {cw}px; display: flex; flex-direction: column; gap: {22 if w>400 else 20}px"><div style="display: flex; align-items: center; gap: 24px"><div style="flex: none; box-shadow: {n("#6a5078","#3a2c4a")}">{ghost("Teo",u)}</div><div><h1 style="margin: 0; font-size: {big}px; line-height: 1; font-weight: 400">Teo left the table</h1><div style="margin-top: 12px; font-size: {fs}px; line-height: 1.3; color: {LILAC}">{ln}</div></div></div>'
    for i,(t,s) in enumerate(OPT): b+=f'<button onClick="{{{{ p{i} }}}}" style="position: relative; width: 100%; min-height: {bh}px; padding: 0 20px 0 60px; border: 0; border-radius: 0; background: {{{{ b{i} }}}}; box-shadow: 0 -4px 0 {{{{ r{i} }}}}, 0 4px 0 {{{{ d{i} }}}}, -4px 0 0 {{{{ r{i} }}}}, 4px 0 0 {{{{ r{i} }}}}; color: {CREAM}; text-align: left; font: inherit"><span style="position: absolute; left: 20px; top: 50%; margin-top: -10px; width: 20px; height: 20px; background: #0c0812; box-shadow: inset 0 0 0 4px #8a6aa6"></span><span style="position: absolute; left: 26px; top: 50%; margin-top: -4px; width: 8px; height: 8px; background: {{{{ m{i} }}}}"></span><span style="display: block; font-size: {fs+2}px">{t}</span><span style="display: block; margin-top: 6px; font-size: {sm}px; line-height: 1.25; color: {LILAC}">{s}</span></button>'
    return b+f'<div style="margin-top: 8px">{link("<span>{{ go }}</span>",go,h=60,fs=24)}</div></div>'
simple('PixelLeft','Someone leaves for good',1280,800,left(1280,800,320,640,96,44,22,20,4,'You opened the table, so you choose what happens next. Round 5 waits for you.',88,'PixelTable'),CH,())
simple('PixelLeftPhone','Someone leaves for good, phone',390,844,left(390,844,22,346,84,28,18,18,3,'You opened the table, so you choose.',96,'PixelPhone'),CH,())
