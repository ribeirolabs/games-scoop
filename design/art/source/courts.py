
import pixel_art as P
from PIL import Image
S=Image.new('RGB',(12*170+20,3*250+20),'#64203a')
R={'K':["##..##","##.##.","####..","###...","####..","##.##.","##..##"],'Q':[".####.","##..##","##..##","##..##","##.###","##..##",".###.#"],'J':["..####","....##","....##","....##","##..##","##..##",".####."]}
for j,st in enumerate('ABC'):
    for i,(r,k) in enumerate((r,k) for r in 'KQJ' for k in 'shdc'):
        c=Image.new('RGBA',(38,56),'#f6ead0'); c.alpha_composite(P.small(r,k,st).im)
        for y,row in enumerate(R[r]):
            for x,q in enumerate(row):
                if q=='#': c.paste(P.hx(P.MARK[k]),(1+x*3,1+y*3,4+x*3,4+y*3))
        S.paste(c.resize((152,224),0).convert('RGB'),(20+i*170,20+j*250))
S.save('shots/_courts.png')
