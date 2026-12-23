# swaps the lettering of every pixel screen, from raw/ to project/
import re,glob,sys,os
NAMES={'{{ head }}','{{ trayTitle }}'}
FAM={'A':("family=Jacquard+24&family=Jersey+10","'Jersey 10'","'Jacquard 24'"),'B':("family=Jersey+10&family=Jersey+15","'Jersey 10'","'Jersey 15'"),'C':("family=Pixelify+Sans:wght@400..700","'Pixelify Sans'","'Pixelify Sans'")}
SZ={'A':({12:18,14:20,16:22,20:26,24:32,28:42,32:46,40:54},{12:24,16:28,20:30,24:38,32:44}),'B':({12:18,14:20,16:22,20:26,24:32,28:42,32:46,40:54},{12:18,16:24,20:28,24:34,32:42}),'C':({12:14,14:16,16:18,20:20,24:24,28:30,32:34,40:42},{12:14,16:18,20:22,24:26,32:34})}
def conv(h,m):
    link,txt,dis=FAM[m];ts,ds=SZ[m]
    h=re.sub(r'css2\?family=[^"]*"',f'css2?{link}&display=swap"',h)
    head,tail=h.split('<script type="text/x-dc"',1)
    head=re.sub(r"font-family: Silkscreen[^;\"]*",f"font-family: {txt}, 'Courier New', monospace; font-weight: 400",head,1)
    base=[16]
    def size(st,d):
        t=ds if d else ts
        q=re.search(r'font-size: (\d+)px',st);n=int(q.group(1)) if q else 16
        new=t.get(n,n)
        st=re.sub(r'font-size: \d+px',f'font-size: {new}px',st) if q else (st.rstrip('; ')+('; ' if st else '')+f'font-size: {new}px')
        l=re.search(r'line-height: (\d+)px',st)
        if l and int(l.group(1))<new*.85: st=st.replace(l.group(0),f'line-height: {round(new*.9)}px')
        if d: st+=f"; font-family: {dis}, serif; font-weight: 400"
        return st
    def el(g):
        tag,at,tx=g.group(1),g.group(2),g.group(3)
        t=tx.strip()
        if not t or tag in('title','style','script'): return g.group(0)
        d=t in NAMES
        q=re.search(r'style="([^"]*)"',at)
        at=at.replace(q.group(0),f'style="{size(q.group(1),d)}"') if q else at+f' style="{size("",d)}"'
        return f'<{tag}{at}>{tx}'
    a,b=head.split('<x-dc>',1);i=b.index('</helmet>')
    b=b[:i]+re.sub(r'<(\w+)((?:\s[^<>]*)?)>([^<>\n]+)(?=<)',el,b[i:])
    # bare text beside elements inherits the root size
    b=re.sub(r"(font-family: '[^>]*?font-weight: 400;? ?)font-size: 16px",lambda g:g.group(1)+f'font-size: {ts[16]}px',b,1)
    return a+'<x-dc>'+b+'<script type="text/x-dc"'+tail
def quiet(h,room=False):
    # calmer picture: flat surfaces, no scanlines or props, bigger card numbers
    h=re.sub(r'<div aria-hidden="true" style="position: absolute; inset: 0; z-index: 80[^>]*></div>','',h)
    if not room:
        for k in ('brick','d1','d2','d3','w1'): h=h.replace(f'fill="url(#{k})"','fill="none"')
        h=h.replace('fill="url(#dk)"','fill="#591c35"')
        for k in ('left: 148px; top: 424px','left: 980px; top: 484px','left: 164px; top: 416px','left: 936px; top: 128px'):
            i=h.find('<div aria-hidden="true" style="position: absolute; '+k)
            if i>0: h=h[:i]+h[h.index('</div>',i)+6:]
        h=re.sub(r'<div style="font-size: 16px; line-height: 20px; color: #cdb9d8">Last [^<]*</div>','',h)
    a=h.find('<path d="{{ s.f0 }}"')
    while a>0 and '<g data-fig' not in h[a-60:a]:
        m=re.compile(r'(?:<path d="\{\{ s\.f\d+ \}\}" fill="\{\{ s\.g\d+ \}\}"></path>)+').match(h,a)
        g='<g data-fig="1" >'+m.group(0)+'</g>'
        h=h[:a]+g+h[m.end():]
        a=h.find('<path d="{{ s.f0 }}"',a+len(g))
    h=h.replace('<path transform="translate(2 2) scale(2)" d="{{ s.rank }}"','<path transform="translate(1 1) scale(3)" d="{{ s.rank }}"')
    h=h.replace("const f = F[c], z","const f = c[0] === 'A' ? null : F[c], z")
    return h
if __name__=='__main__':
    for f in glob.glob('raw/Pixel*.dc.html'): open('project/'+os.path.basename(f),'w').write(conv(quiet(open(f).read(),'Rooftop' in f or 'Train' in f),'A'))
