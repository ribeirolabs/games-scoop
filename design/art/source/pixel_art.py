# Pixel artwork drawn on small grids, exported as one path per colour.
from PIL import Image, ImageDraw
INK='#1c1226'
def hx(c): return tuple(int(c[i:i+2],16) for i in (1,3,5))
class Art:
    def __init__(s,w,h): s.w,s.h=w,h; s.im=Image.new('RGBA',(w,h),(0,0,0,0)); s.d=ImageDraw.Draw(s.im)
    def r(s,x0,y0,x1,y1,c): s.d.rectangle((x0,y0,x1,y1),fill=hx(c)+(255,)); return s
    def e(s,x0,y0,x1,y1,c): s.d.ellipse((x0,y0,x1,y1),fill=hx(c)+(255,)); return s
    def p(s,pts,c): s.d.polygon(pts,fill=hx(c)+(255,)); return s
    def px(s,c,*pts):
        for x,y in pts:
            if 0<=x<s.w and 0<=y<s.h: s.im.putpixel((x,y),hx(c)+(255,))
        return s
    def l(s,x0,y0,x1,y1,c): s.d.line((x0,y0,x1,y1),fill=hx(c)+(255,)); return s
    def get(s,x,y):
        if not(0<=x<s.w and 0<=y<s.h): return None
        q=s.im.getpixel((x,y)); return None if q[3]==0 else '#%02x%02x%02x'%q[:3]
    def shade(s,a,b,f):
        for y in range(s.h):
            for x in range(s.w):
                if s.get(x,y)==a and f(x,y): s.px(b,(x,y))
        return s
    def outline(s,c=INK):
        t=[(x,y) for y in range(s.h) for x in range(s.w) if s.get(x,y) is None and any(s.get(x+a,y+b) for a,b in((1,0),(-1,0),(0,1),(0,-1)))]
        s.px(c,*t); return s
    def over(s,o,dx=0,dy=0):
        s.im.alpha_composite(o.im,(dx,dy)); return s
    def layers(s):
        out={}
        for y in range(s.h):
            x=0
            while x<s.w:
                c=s.get(x,y)
                if c is None: x+=1; continue
                w=1
                while x+w<s.w and s.get(x+w,y)==c: w+=1
                out.setdefault(c,[]).append(f'M{x} {y}h{w}v1h-{w}z'); x+=w
        return [(''.join(v),k) for k,v in out.items()]
    def svg(s,u,style=''):
        return f'<svg style="display: block; {style}" width="{s.w*u}" height="{s.h*u}" viewBox="0 0 {s.w} {s.h}" shape-rendering="crispEdges" aria-hidden="true">'+''.join(f'<path d="{d}" fill="{c}"></path>' for d,c in s.layers())+'</svg>'
G,GD,GL='#e2a02e','#98601c','#ffd97a'
W,WD='#f7efdc','#c9b79c'
SK={'pale':('#f1c49a','#c98a63'),'tan':('#d99a68','#a86a42'),'brown':('#a8683f','#774428'),'deep':('#7c4a30','#54301f')}
SUIT={'s':('#51456e','#332a4c','#7d70a0'),'h':('#c42f3a','#861f30','#e8625c'),'d':('#2a68c0','#1a3f82','#5f98e4'),'c':('#23824f','#125232','#54b078')}
MARK={'s':'#2a2036','h':'#c42f3a','d':'#2562b8','c':'#1f7a4a'}
SHAPE={
'h':["..##...##..",".####.####.","###########","###########","###########",".#########.","..#######..","...#####...","....###....",".....#....."],
'd':[".....#.....","....###....","...#####...","..#######..",".#########.","###########",".#########.","..#######..","...#####...","....###....",".....#....."],
's':[".....#.....","....###....","...#####...","..#######..",".#########.","###########","###########","####.#.####",".##..#..##.","....###....","...#####..."],
'c':["....###....","...#####...","...#####...","....###....",".###.#.###.","###########","###########",".###.#.###.",".....#.....","....###....","...#####..."]}
def mark(a,k,x,y,c=None):
    a.px(c or MARK[k],*[(x+i,y+j) for j,r in enumerate(SHAPE[k]) for i,ch in enumerate(r) if ch=='#'])
def face(a,x0,y0,x1,y1,sk):
    S,D=SK[sk]
    a.r(x0,y0,x1,y1,S)
    a.shade(S,D,lambda x,y:x0<=x<=x1 and y0<=y<=y1 and x>=x1-1)
    return S,D
KING={'s':('pale','#8d8aa0','#5d5874','none'),'h':('tan','#6e2f1e','#43180f','none'),'d':('deep','#e6e0d4','#a9a194','none'),'c':('pale','#c9762c','#87481a','none')}
QUEEN={'s':('deep','#241a30','#120b1a'),'h':('pale','#d9a441','#99691f'),'d':('tan','#2a1a2e','#150c18'),'c':('pale','#a63f24','#6b2413')}
JACK={'s':('tan','#33241f','#1d1310'),'h':('brown','#1f1520','#0f0a10'),'d':('pale','#d8a850','#996f27'),'c':('deep','#2a1a16','#140c0a')}
def king(k):
    sk,H,HD,_=KING[k]; C,CD,CL=SUIT[k]; a=Art(38,56)
    # hair behind, robe
    a.r(10,25,27,42,H).r(9,28,9,40,H).r(28,28,28,40,HD)
    a.p([(1,56),(2,49),(6,45),(31,45),(35,49),(36,56)],C)
    a.shade(C,CD,lambda x,y:x>=27 and y>=44)
    a.p([(6,44),(12,41),(25,41),(31,44),(27,49),(19,51),(10,49)],W)
    a.shade(W,WD,lambda x,y:x>=25)
    a.px(INK,(9,45),(13,47),(28,45),(24,47),(11,43),(26,43))
    a.r(17,50,20,54,G).px(GL,(17,50),(17,51)).px(GD,(20,53),(20,54),(19,54)).px(CL,(18,52),(19,52))
    # face
    S,D=face(a,12,24,25,37,sk)
    a.r(12,24,13,33,H).r(24,24,25,33,HD)
    # beard
    a.p([(12,33),(25,33),(24,41),(20,46),(17,46),(13,41)],H)
    a.shade(H,HD,lambda x,y:y>=33 and x>=21)
    a.r(14,32,17,33,H).r(20,32,23,33,H).r(17,34,20,34,'#7a2a2e')
    a.px(HD,(15,37),(17,40),(16,43),(19,38),(18,44))
    a.r(18,29,19,31,D).px(S,(18,29))
    # stern brows, eyes
    a.r(14,27,16,27,HD).r(21,27,23,27,HD).px(HD,(17,28),(20,28))
    a.px(W,(14,29),(16,29),(21,29),(23,29)).px(INK,(15,29),(22,29))
    # crown
    a.r(11,20,26,24,G)
    if k in 'sd':
        for x in (11,18,25): a.r(x,17,x+1,20,G)
        a.px(GL,(11,17),(18,17),(25,17)); a.r(18,16,19,16,G)
    else:
        a.p([(11,20),(12,17),(15,20)],G).p([(22,20),(25,17),(26,20)],G).p([(16,20),(18,16),(19,16),(21,20)],G)
    a.r(11,24,26,24,GD).r(11,21,12,22,GL).px(CL,(14,22),(18,22),(19,22),(23,22)).px(CD,(14,23),(18,23),(19,23),(23,23))
    a.shade(G,GD,lambda x,y:x>=25)
    b=Art(38,56)
    if k in 'sh':   # sceptre
        b.r(33,27,33,55,G).e(31,22,35,26,G).px(GL,(32,23),(33,22)).px(GD,(35,25),(34,26)); b.r(31,46,35,49,S).r(35,47,35,49,D).px(D,(33,49),(32,49))
    else:           # sword held upright
        b.r(33,24,34,43,'#dfe3ea').r(34,24,34,43,'#8f97ab').px('#dfe3ea',(33,23)).r(30,44,37,44,G).r(33,45,34,52,GD).r(31,46,35,49,S).px(D,(35,48),(35,49),(33,49))
    a.outline(); b.outline(); return a.over(b)
def queen(k):
    sk,H,HD=QUEEN[k]; C,CD,CL=SUIT[k]; a=Art(38,56)
    # fan collar
    a.p([(5,46),(3,33),(8,30),(29,30),(34,33),(32,46)],CD)
    for x,y in ((5,35),(6,40),(32,35),(31,40)): a.px(G,(x,y),(x,y+1))
    # hair
    if k in 'hc': a.e(8,20,29,42,H).r(8,31,29,46,H)
    elif k=='s': a.e(7,17,30,40,H)
    else: a.e(9,20,28,38,H).r(9,29,28,50,H)
    a.shade(H,HD,lambda x,y:x>=25)
    for x in (10,12,27,25): a.px(HD if x<20 else H,(x,36),(x,37),(x,40),(x,41))
    # dress and neck
    S,D=SK[sk]
    a.p([(4,56),(6,50),(12,46),(25,46),(31,50),(33,56)],C)
    a.shade(C,CD,lambda x,y:x>=26 and y>=46)
    a.p([(12,46),(25,46),(21,53),(16,53)],S)
    a.r(16,38,21,46,S).r(16,39,21,40,D).r(21,40,21,47,D)
    a.r(14,46,23,46,G).px(GD,(22,46),(23,46)).r(18,47,19,49,CL).px(CD,(19,49)).px(GL,(15,46))
    # face
    face(a,13,25,24,36,sk); a.r(14,37,23,37,S).r(16,38,21,38,D).px(D,(23,37))
    a.r(13,24,24,25,H).px(H,(13,26),(13,27),(24,26),(24,27),(14,26),(23,26)).px(H,(13,28),(24,28))
    a.r(15,28,17,28,HD).r(20,28,22,28,HD)
    a.px(INK,(14,29),(15,30),(16,30),(23,29),(21,30),(22,30)).px(W,(17,30),(20,30))
    a.px(D,(19,32),(19,33)).r(17,35,20,35,'#b3303c').px('#7d1f30',(18,36),(19,36))
    a.px('#e0806a' if sk in('pale','tan') else D,(14,33),(15,33),(22,33),(23,33))
    a.px(GL,(12,34)).px(G,(12,35),(25,34),(25,35))
    # tiara
    a.r(12,21,25,23,G).r(12,23,25,23,GD).p([(15,21),(18,16),(19,16),(22,21)],G).r(12,19,12,21,G).r(25,19,25,21,GD)
    a.px(GL,(12,19),(13,21),(17,18),(18,16)).r(18,19,19,20,CL).px(CD,(19,20))
    b=Art(38,56)
    if k in 'hd':  # rose
        b.r(5,38,5,52,'#1f6a3c').px('#1f6a3c',(6,43),(7,42),(4,46),(3,45)); b.e(2,31,8,37,CL if k=='d' else '#e8625c').px(C,(4,33),(5,34),(6,33),(5,36),(4,35)).px(CD,(5,33),(7,35)); b.r(3,48,7,51,S).px(D,(7,50),(7,51),(5,51))
    else:          # goblet
        b.r(2,34,9,39,G).r(3,40,8,41,G).r(5,42,6,47,GD).r(2,34,3,38,GL).r(8,35,9,39,GD).r(3,34,8,34,'#7d1f30'); b.r(3,45,8,49,S).px(D,(8,47),(8,48),(8,49),(5,49))
    a.outline(); b.outline(); return a.over(b)
def jack(k):
    sk,H,HD=JACK[k]; C,CD,CL=SUIT[k]; a=Art(38,56); S,D=SK[sk]
    a.r(10,25,27,39,H).r(9,28,28,37,H).shade(H,HD,lambda x,y:x>=25)
    a.p([(3,56),(5,49),(11,45),(26,45),(32,49),(34,56)],C)
    a.shade(C,CD,lambda x,y:x>=26 and y>=45)
    a.r(16,38,21,46,S).r(16,39,21,40,D)
    a.p([(12,44),(25,44),(22,48),(15,48)],W).px(WD,(24,45),(23,46),(22,47),(21,48),(23,45)).r(18,45,19,48,WD)
    a.p([(6,48),(10,46),(29,56),(22,56)],G); a.shade(G,GD,lambda x,y:y-x*.6>=41)
    face(a,12,25,25,36,sk); a.r(13,37,24,37,S).r(15,38,22,38,D).px(D,(24,37))
    a.r(12,24,25,26,H).r(12,27,13,30,H).px(H,(14,27),(15,27),(24,27),(25,27),(25,28)).px(HD,(20,26),(17,26))
    a.r(14,28,16,28,HD).r(21,28,23,28,HD)
    a.px(W,(14,30),(16,30),(21,30),(23,30)).px(INK,(15,30),(22,30),(15,29),(22,29))
    a.px(D,(19,31),(19,32),(18,33)).r(17,35,21,35,'#7a2a2e').px('#7a2a2e',(22,34))
    if k in 'sc': a.r(16,34,21,34,HD).px(HD,(18,37),(19,37),(18,38),(19,38))
    # cap and feather
    a.p([(9,22),(11,18),(18,16),(26,18),(29,22),(28,24),(10,24)],C)
    a.shade(C,CD,lambda x,y:y<25 and x>=24); a.r(12,19,15,20,CL).r(10,23,28,24,G).r(24,23,28,24,GD)
    b=Art(38,56)
    b.p([(24,22),(27,17),(33,15),(36,18),(35,22),(31,20),(27,23)],W).l(25,22,34,17,WD).px(WD,(33,20),(30,19),(35,21))
    q=Art(38,56)
    if k in 'sd':  # halberd
        q.r(5,20,5,55,'#8a4f28').r(4,17,6,20,'#dfe3ea').px('#dfe3ea',(5,15),(5,16)).p([(6,22),(10,20),(10,28),(6,27)],'#dfe3ea').r(9,21,10,28,'#8f97ab').r(2,23,4,24,'#8f97ab')
        q.r(3,46,7,49,S).px(D,(7,48),(7,49),(5,49))
    else:          # rolled letter
        q.r(2,38,7,48,W).r(6,38,7,48,WD).r(2,38,7,38,'#fffaf0').r(2,42,7,43,C).r(3,44,7,47,S).px(D,(7,46),(7,47),(5,47))
    a.outline(); b.outline(); q.outline(); return a.over(b).over(q)
def court_fig(rank,k):
    a={'K':king,'Q':queen,'J':jack}[rank](k)
    bg=Art(38,56)
    T={'s':'#e4d8cf','h':'#f3d3bd','d':'#d9dccd','c':'#dfdfbc'}[k]
    for y in range(17,56):
        for x in range(38):
            if (x+y)%2==0 and y>21+abs(x-18.5)*.0: bg.px(T,(x,y))
    bg.r(0,30,37,55,T)
    bg.over(a); mark(bg,k,25,2); return bg
def ace_fig(k):
    C,CD,CL=SUIT[k]; a=Art(38,56)
    cx=19
    # filigree half, mirrored, top and bottom
    half=[(18,17),(17,18),(16,18),(15,17),(14,18),(13,19),(12,19),(11,18),(11,17),(12,16),(13,16),(10,19),(9,20),(8,21),(7,22),(6,23),(5,24),(5,25),(5,26),(6,27),(7,27),(8,26),(7,25),(4,27),(4,28),(4,29),(3,30),(3,31),(3,32),(3,33),(3,34),(4,33),(5,34),(6,34)]
    pts=set()
    for x,y in half:
        for X in (x,37-x):
            pts|={(X,y+1),(X,69-y)}
    a.px(GD,*[(x,y+1) for x,y in pts]); a.px(G,*pts)
    for x,y in ((18,14),(19,14),(18,55-0)): pass
    a.r(18,15,19,18,G).r(18,53,19,55,G).px(GL,(18,15),(18,53)).r(17,16,20,16,G)
    # double-size suit with bevel
    b=[(x,y) for y,r in enumerate(SHAPE[k]) for x,ch in enumerate(r) if ch=='#']; big=set()
    for x,y in b: big|={(x*2,y*2),(x*2+1,y*2),(x*2,y*2+1),(x*2+1,y*2+1)}
    # soften stair corners
    for x,y in list(big):
        pass
    ox,oy=8,(26 if k=='h' else 25)
    a.px(MARK[k],*[(ox+x,oy+y) for x,y in big])
    edge=[(x,y) for x,y in big if (x+1,y) not in big or (x,y+1) not in big]
    hi=[(x,y) for x,y in big if ((x-1,y) not in big or (x,y-1) not in big) and (x,y) not in edge]
    a.px({'s':'#120b1a','h':'#7f1a2c','d':'#173c7c','c':'#0f4a2e'}[k],*[(ox+x,oy+y) for x,y in edge])
    a.px(CL,*[(ox+x,oy+y) for x,y in hi])
    a.px(GL,(18,34),(19,35),(18,36),(17,35)); a.px(G,(18,35))
    return a
FIG={r+k:(ace_fig(k) if r=='A' else court_fig(r,k)) for r in 'AKQJ' for k in 'shdc'}
NL=max(len(f.layers()) for f in FIG.values())
# ------- simple court figures: 19 x 28 cells, the same 4px grid as the rest of the game
import os
COURT_STYLE=os.environ.get('COURT','A')
MINI={'h':[".##.##.","#######","#######","#######",".#####.","..###..","...#..."],'d':["...#...","..###..",".#####.","#######",".#####.","..###..","...#..."],
's':["...#...","..###..",".#####.","#######","#######","#.###.#","..###.."],'c':["..###..","..###..","#######","#######","##.#.##","...#...","..###.."]}
def rows(a,y,spans,c):
    for i,q in enumerate(spans):
        for x0,x1 in q: a.r(x0,y+i,x1,y+i,c)
def small(rank,k,style):
    a=Art(19,28); C,CD,CL=SUIT[k]; M=MARK[k]; T=12 if style!='C' else 13
    sk,H,HD=(KING[k][:3] if rank=='K' else QUEEN[k] if rank=='Q' else JACK[k]); S,D=SK[sk]
    gold,gd,ink,lip=G,GD,INK,'#a8323f'
    if style=='B': H=HD=C=CD=M; S=None; D=M; ink=M; lip=M
    if style=='C':
        if rank=='K':
            rows(a,T+1,[[(9,9)],[(2,2),(8,10),(16,16)],[(2,3),(8,10),(15,16)],[(2,4),(7,11),(14,16)],[(2,5),(7,11),(13,16)],[(2,16)],[(2,16)],[(2,16)]],G); a.r(2,T+10,16,T+11,M).r(2,T+13,16,T+14,G).r(2,T+9,16,T+9,G).r(2,T+12,16,T+12,G)
            a.r(4,T+7,4,T+7,M).r(9,T+6,9,T+7,M).r(14,T+7,14,T+7,M)
        elif rank=='Q':
            rows(a,T+3,[[(9,9)],[(8,10)],[(5,5),(8,10),(13,13)],[(2,2),(5,6),(8,10),(12,13),(16,16)],[(2,3),(5,13),(15,16)],[(2,16)],[(3,15)],[(4,14)]],G); a.r(9,T+5,9,T+6,M).r(5,T+8,5,T+8,M).r(13,T+8,13,T+8,M).r(9,T+8,9,T+8,M)
        else:
            rows(a,T+4,[[(5,11)],[(3,13)],[(2,14)],[(2,15)],[(2,16)]],M); a.r(1,T+9,17,T+10,G); rows(a,T,[[(15,17)],[(14,17)],[(13,16)],[(13,15)],[(12,14)],[(12,13)],[(12,13)]],G)
        return stamp(a,k)
    if rank=='K':
        a.r(2,T+14,16,T+14,C).r(1,T+15,17,T+16,C)
        a.r(4,T+5,14,T+12,H).r(5,T+13,13,T+13,H).r(6,T+14,12,T+14,H).r(8,T+15,10,T+15,H)
        if S: a.r(5,T+5,13,T+8,S).r(9,T+8,9,T+8,D)
        else: a.d.rectangle((5,T+5,13,T+8),fill=(0,0,0,0))
        a.px(ink,(7,T+6),(11,T+6),(7,T+7),(11,T+7))
        if S: a.r(8,T+10,10,T+10,HD)
        else: a.d.rectangle((8,T+10,10,T+10),fill=(0,0,0,0))
        rows(a,T,[[(4,4),(9,9),(14,14)],[(4,4),(9,9),(14,14)],[(4,5),(8,10),(13,14)],[(4,14)],[(4,14)]],gold); a.px(M,(9,T+3),(6,T+3),(12,T+3))
    elif rank=='Q':
        a.r(4,T+3,14,T+4,H).r(3,T+5,15,T+13,H).r(4,T+14,14,T+14,H)
        a.r(3,T+15,15,T+15,C).r(2,T+16,16,T+16,C)
        if S: a.r(6,T+5,12,T+11,S).r(8,T+12,10,T+14,S)
        else: a.d.rectangle((6,T+5,12,T+11),fill=(0,0,0,0)); a.d.rectangle((8,T+12,10,T+14),fill=(0,0,0,0))
        a.px(H,(6,T+5),(7,T+5),(11,T+5),(12,T+5),(6,T+6),(12,T+6),(6,T+11),(12,T+11))
        a.px(ink,(7,T+7),(11,T+7),(7,T+8),(11,T+8)).r(8,T+10,10,T+10,lip)
        a.r(7,T+14,11,T+14,gold)
        rows(a,T,[[(9,9)],[(5,5),(9,9),(13,13)],[(5,6),(8,10),(12,13)],[(5,13)]],gold); a.px(M,(9,T+2))
    else:
        a.r(3,T+4,15,T+11,H)
        a.r(3,T+14,15,T+14,C).r(2,T+15,16,T+16,C)
        if S: a.r(5,T+5,13,T+11,S).r(7,T+12,11,T+13,S)
        else: a.d.rectangle((5,T+5,13,T+11),fill=(0,0,0,0)); a.d.rectangle((8,T+12,10,T+13),fill=(0,0,0,0))
        a.px(H,(5,T+5),(6,T+5),(5,T+6)) if S else None
        a.px(ink,(7,T+7),(11,T+7),(7,T+8),(11,T+8)).px('#7a3a30' if S else ink,(8,T+10),(9,T+10),(10,T+10),(11,T+9))
        a.r(6,T+13,12,T+13,gold)
        rows(a,T+1,[[(5,12)],[(3,14)],[(2,15)]],C); a.r(2,T+4,16,T+4,gold)
        rows(a,T-1,[[(16,17)],[(15,17)],[(14,16)],[(13,15)],[(13,14)]],gold)
    return stamp(a,k)
def stamp(a,k):
    a.px(MARK[k],*[(11+x,2+y) for y,r in enumerate(MINI[k]) for x,c in enumerate(r) if c=='#'])
    b=Art(38,56); b.im=a.im.resize((38,56),0); b.d=ImageDraw.Draw(b.im); return b
FIG={r+k:small(r,k,COURT_STYLE) for r in 'KQJ' for k in 'shdc'}
NL=max(len(f.layers()) for f in FIG.values())
# ------- players, 24 x 28
def bust(name):
    a=Art(24,28)
    if name=='Bia':
        a.r(0,0,23,27,'#5b3f73').r(0,18,23,27,'#4a3262'); S,D='#dda376','#b0744d'; H,HL='#241629','#4a3152'
        a.r(4,3,19,20,H).r(5,2,18,2,H).r(3,6,3,19,H).r(20,6,20,19,H)
        a.r(3,23,20,27,'#c98be0').r(5,22,18,22,'#c98be0').r(1,25,22,27,'#c98be0').r(17,23,22,27,'#8f5aa8')
        a.r(10,19,14,23,S).r(10,19,14,20,D).p([(9,22),(15,22),(12,25)],S)
        a.r(7,8,17,18,S).r(8,19,16,19,S).r(16,9,17,18,D)
        a.r(6,4,17,7,H).r(6,8,8,8,H).px(H,(17,8),(16,8),(6,9)).r(7,4,11,4,HL).r(5,6,5,10,HL)
        a.r(8,10,10,10,H).r(13,10,15,10,H).px(H,(15,9))          # raised brow
        a.px('#fff6e4',(8,12),(10,12),(13,12),(15,12)).px(INK,(9,12),(14,12),(9,13),(14,13),(8,11),(9,11),(10,11),(13,11),(14,11),(15,11))
        a.px(D,(12,14),(12,15)).r(10,17,14,17,'#a8323f').px('#a8323f',(15,16))   # smirk
        a.px('#ffd070',(6,15),(6,16),(18,15),(18,16)).px('#e2a02e',(6,17),(18,17))
    elif name=='Marina':
        a.r(0,0,23,27,'#8a4a24').r(0,18,23,27,'#733a1c'); S,D='#f2c79c','#cf9468'; H,HD,HL='#b4431f','#7d2812','#e06b35'
        a.r(9,0,15,4,H).r(8,1,16,3,H).r(9,1,11,1,HL)
        a.r(5,5,18,12,H).r(6,4,17,4,H).r(4,7,19,13,H).r(17,6,19,13,HD)
        a.r(3,23,20,27,'#2f8f8a').r(5,22,18,22,'#2f8f8a').r(1,25,22,27,'#2f8f8a').r(17,23,22,27,'#1c5c5c').r(9,22,15,23,'#54b8ae')
        a.r(10,19,14,22,S).r(10,19,14,20,D)
        a.r(6,8,17,17,S).r(7,18,16,18,S).r(9,19,14,19,D).r(16,9,17,17,D)
        a.p([(6,9),(6,6),(17,6),(17,9),(14,7),(10,8)],H).r(7,6,10,6,HL)
        for x in (6,13): a.r(x,10,x+4,14,INK).r(x+1,11,x+3,13,'#fff6e4').px(INK,(x+2,12),(x+2,13)).px('#9fdcd4',(x+3,11))
        a.r(11,11,12,11,INK).px(D,(12,14),(12,15)).r(10,17,14,17,'#8f2f34').r(11,16,13,16,'#fff6e4').px('#8f2f34',(9,16),(15,16),(10,16),(14,16))
        a.px('#e88f70',(7,15),(8,15),(15,15),(16,15))
    elif name=='Teo':
        a.r(0,0,23,27,'#2c5a68').r(0,18,23,27,'#234955'); S,D='#a5673e','#794628'; H='#1f1416'
        a.r(3,24,20,27,'#d8dde0').r(5,23,18,23,'#d8dde0').r(1,26,22,27,'#d8dde0').r(17,24,22,27,'#98a4ac')
        a.r(10,19,14,24,S).r(10,20,14,21,D)
        a.r(6,7,17,18,S).r(16,8,17,18,D).r(5,11,5,13,S).r(18,11,18,13,D)
        a.r(5,3,18,8,'#d9762c').r(6,2,17,2,'#d9762c').r(7,1,15,1,'#d9762c').r(16,3,18,8,'#9a4c18').r(5,7,18,8,'#9a4c18').r(7,3,9,3,'#f2a45c').r(7,4,7,5,'#f2a45c')
        a.r(7,10,10,10,H).r(13,10,16,10,H).px(H,(10,11),(13,11))   # frown
        a.px('#fff6e4',(8,12),(9,12),(14,12),(15,12)).px(INK,(9,12),(14,12))
        a.px(D,(12,13),(12,14),(11,15))
        a.r(6,14,7,19,H).r(16,14,17,19,H).r(8,16,15,20,H).r(9,21,14,21,H).r(10,18,14,18,'#c4705e').px(H,(10,17)).px('#3d2a2c',(8,18),(9,20),(13,20))
        a.r(11,16,12,16,H)
    else:
        a.r(0,0,23,27,'#7a2c40').r(0,18,23,27,'#642236'); S,D='#e4ae80','#b77b52'; H,HL='#2b1c1a','#573a32'
        a.r(3,23,20,27,'#2a2036').r(5,22,18,22,'#2a2036').r(1,25,22,27,'#2a2036').r(9,22,15,24,'#f2b63c')
        a.r(10,19,14,23,S).r(10,19,14,20,D)
        a.r(6,6,17,17,S).r(7,18,16,18,S).r(16,7,17,17,D).r(5,10,5,13,S).r(18,10,18,13,D)
        a.r(5,3,18,6,H).r(7,2,17,2,H).r(5,7,6,9,H).r(17,7,18,9,H).r(9,7,12,7,H).r(8,3,12,3,HL).px(HL,(6,5),(14,4))
        a.r(8,10,10,10,H).r(13,10,15,10,H).px('#fff6e4',(8,12),(10,12),(13,12),(15,12)).px(INK,(9,12),(14,12),(9,11),(14,11))
        a.px(D,(12,14),(12,15)).r(10,17,14,17,'#8f3a34').px('#8f3a34',(9,16))
        a.r(7,18,16,18,D).px(D,(8,17),(15,17))
    return a
BUST={k:bust(k) for k in ('Bia','Marina','Teo','You')}
# ------- card backs, 19 x 28 at 4px
def back(kind):
    a=Art(19,28)
    if kind=='lattice':
        a.r(0,0,18,27,'#7a2038').r(1,1,17,26,'#a63048')
        for y in range(2,26):
            for x in range(2,17):
                if (x+y)%6==0 or (x-y)%6==0: a.px('#e8a05c',(x,y))
                elif (x+y)%6==3 and (x-y)%6==3: a.px('#ffd97a',(x,y))
        a.r(6,10,12,17,'#4a1226').r(7,9,11,18,'#4a1226').r(8,11,10,16,'#e2a02e').r(7,13,11,14,'#e2a02e').px('#ffd97a',(8,11),(8,12),(7,13)).px('#4a1226',(9,13),(9,14))
    elif kind=='moon':
        a.r(0,0,18,27,'#231a40').r(1,1,17,26,'#352a63')
        a.e(4,7,14,17,'#f2d08a').e(7,6,16,15,'#352a63').px('#fff2c8',(5,9),(4,11),(5,13))
        a.px('#fff2c8',(4,4),(13,4),(15,19),(3,20),(10,3),(12,10),(14,13)); a.px('#9a8cd8',(7,4),(15,7),(6,20),(12,21),(2,15))
        a.p([(1,26),(1,24),(5,21),(8,24),(12,20),(17,24),(17,26)],'#1b1433')
    else:
        a.r(0,0,18,27,'#123f42').r(1,1,17,26,'#1d6464')
        for y in range(2,26):
            for x in range(2,17):
                q=(y+abs(9-x))%6
                if q==0: a.px('#58b8a8',(x,y))
                elif q==3: a.px('#2f8480',(x,y))
        a.r(9,2,9,25,'#e2a02e').e(6,10,12,17,'#123f42').r(8,12,10,15,'#e2a02e').px('#ffd97a',(8,12),(8,13))
    for x,y in((1,1),(17,1),(1,26),(17,26)): a.px('#f6ead0',(x,y))
    return a
BACK={k:back(k) for k in('lattice','moon','palm')}
if __name__=='__main__':
    S=Image.new('RGB',(38*8*4+80,56*4*4+20),'#f6ead0')
    S=Image.new('RGB',(4*160+4*110+20,4*232),'#f6ead0')
    for j,r in enumerate('KQJA'):
        for i,k in enumerate('shdc'):
            im=FIG[r+k].im.resize((152,224),0); S.paste(im,(i*160,j*232),im)
    for i,k in enumerate(BUST): im=BUST[k].im.resize((192,224),0); S.paste(im,(660+(i%2)*200,(i//2)*232),im)
    for i,k in enumerate(BACK): im=BACK[k].im.resize((114,168),0); S.paste(im,(660+i*130,480),im)
    S.save('shots/_art.png'); print(NL)
