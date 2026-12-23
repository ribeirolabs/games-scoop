from pxkit import *
import pixel_art as A
from PIL import ImageDraw
RED='#c42f3a'
def seal(u=4,style=''):
    """The red stamp: thirteen, written top to bottom. Three bars = three rows."""
    a=Art(16,30);a.r(1,0,14,29,RED).r(0,1,15,28,RED)
    a.r(3,7,12,8,CREAM).r(7,3,8,12,CREAM)
    a.r(4,17,11,18,CREAM).r(5,21,10,22,CREAM).r(3,25,12,26,CREAM)
    for x,y in ((0,9),(15,4),(15,5),(0,22),(6,29),(11,0)): a.im.putpixel((x,y),(0,0,0,0))
    a.px('#e0545a',(2,2),(13,14),(3,27),(12,20))
    return a.svg(u,style)
SKIN={'Bia':'#dda376','Marina':'#f2c79c','Teo':'#a5673e'}
def shock(nm,u):
    s=A.BUST[nm];a=Art(24,28);a.im=s.im.copy();a.d=ImageDraw.Draw(a.im);S=SKIN[nm];W,M='#fff6e4','#3a1220'
    if nm=='Marina':
        a.r(9,15,15,17,S)
        for x in (6,13): a.r(x+1,11,x+3,13,W).px(INK,(x+2,12))
        a.r(11,16,13,18,M).px('#c9503f',(12,18))
        a.px('#b4431f',(8,8),(9,8),(14,8),(15,8))
    elif nm=='Bia':
        a.r(8,10,15,17,S).px('#b0744d',(12,14))
        a.r(8,9,10,9,'#241629').r(13,9,15,9,'#241629')
        for x in (8,13): a.r(x,11,x+2,13,W).px(INK,(x+1,12))
        a.r(11,16,13,18,'#5a1c28').px('#c9503f',(12,18))
    else:
        a.r(7,10,10,12,S).r(13,10,16,12,S)
        a.r(7,9,10,9,'#1f1416').r(13,9,16,9,'#1f1416')
        for x in (8,13): a.r(x,11,x+2,13,W).px(INK,(x+1,12))
        a.r(11,17,13,19,'#5a2018').px('#c4705e',(12,19))
    return a.svg(u)
def leap(u=4):
    """The cat, very awake, mid jump."""
    a=Art(46,30);B,D,L='#c9742c','#8a4a1a','#efa85c'
    a.e(12,9,36,21,B)                                      # body
    a.r(33,8,36,14,B).r(36,3,39,10,B).r(38,0,41,5,B).r(40,0,43,2,D)   # tail
    for x in (19,24,29): a.r(x,9,x+1,13,D)
    a.p([(30,17),(36,17),(43,25),(39,27)],B).r(40,24,44,26,L)          # back leg
    a.p([(27,18),(33,19),(37,27),(33,28)],D).r(34,26,38,28,L)
    a.p([(13,17),(18,18),(8,27),(4,26)],B).r(2,25,7,27,L)              # front legs
    a.p([(17,18),(21,19),(14,29),(11,28)],D).r(9,27,13,29,L)
    a.e(4,4,18,17,B).p([(5,7),(4,0),(10,5)],B).p([(12,5),(18,0),(18,8)],B)
    a.px('#e88f70',(6,3),(6,4),(16,3),(16,4))
    a.r(6,8,8,11,'#fff6e4').r(12,8,14,11,'#fff6e4').px('#1c1226',(7,9),(7,10),(13,9),(13,10))
    a.r(9,14,11,15,'#3a1220').px('#e88f70',(10,12)).r(9,5,9,6,D).r(12,5,12,6,D)
    return a.svg(u)
def at(x,y,h,cls='',ex=''): return f'<div aria-hidden="true" class="{cls}" style="position: absolute; left: {x}px; top: {y}px; {ex}">{h}</div>'
def rect(x0,y0,x1,y1,c): return f'<path d="M{x0} {y0}h{x1-x0}v{y1-y0}h-{x1-x0}z" fill="{c}"></path>'
def svg(w,h,s,cls=''): return f'<svg class="{cls}" style="position: absolute; left: 0; top: 0" width="{w}" height="{h}" viewBox="0 0 {w} {h}" shape-rendering="crispEdges" aria-hidden="true">{s}</svg>'
