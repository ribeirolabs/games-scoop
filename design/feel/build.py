import json
s=open('page.html').read();S=json.load(open('sprites.json'))
for k,f in (('RULES','rules.js'),('DEALS','deals.json'),('SPRITES','sprites.json')): s=s.replace(f'/*{k}*/',open(f).read().strip())
open('index.html','w').write(s);print(len(s),sorted(S))
