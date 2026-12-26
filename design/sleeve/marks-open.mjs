// Plays runs of open face and says when special cards would come. From the root of the repo:
//   node design/sleeve/marks-open.mjs steadier 400 10,25,40 [seed]     without cards: 'none' for the marks
// casual, bolder, steadier: how many ways each start is played out, and what not fouling is worth to them beside the points.
const G=new URL('../../',import.meta.url);
const {bestBoard}=await import(new URL('apps/web/src/solo/best.ts',G));
const {isFoul,rowBonuses,offer,streakPays}=await import(new URL('packages/rules/src/index.ts',G));
const [who='steadier',runs='100',marks='10,25,40',seed0='1']=process.argv.slice(2);
const [R,CARE]={casual:[3,0],bolder:[8,1.5],steadier:[15,4]}[who],RUNS=+runs,SPEC=marks!=='none',MARKS=SPEC?marks.split(',').map(Number):[];
let sd=+seed0*7919+13; const rnd=()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}; const ri=n=>Math.floor(rnd()*n);
const rk=c=>(c>>2)+2, su=c=>c&3, str=c=>'23456789TJQKA'[c>>2]+'shdc'[c&3];
const cnt=new Int8Array(15);
// score comparable between rows: kind then ranks, 15-ary, 5 digits
function sc(row){cnt.fill(0);let fl=row.length===5,s0=su(row[0]);for(const c of row){cnt[rk(c)]++;if(su(c)!==s0)fl=false}
 let four=0,three=0,p1=0,p2=0;const kick=[];for(let r=14;r>=2;r--){const n=cnt[r];if(n===4)four=r;else if(n===3)three=r;else if(n===2){if(p1)p2=r;else p1=r}else if(n===1)kick.push(r)}
 let kind=0,v=kick;
 if(four){kind=7;v=[four,...kick]}else if(three&&p1){kind=6;v=[three,p1]}else if(three){kind=3;v=[three,...kick]}else if(p2){kind=2;v=[p1,p2,...kick]}else if(p1){kind=1;v=[p1,...kick]}
 else if(row.length===5){let st=0;if(kick[0]-kick[4]===4)st=kick[0];else if(kick[0]===14&&kick[1]===5)st=5;if(st){kind=fl?8:4;v=[st]}else if(fl)kind=5}
 let x=kind;for(let i=0;i<5;i++)x=x*15+(v[i]??0);return x}
const F5=15**5, kindOf=s=>Math.floor(s/F5);
const MID=[0,0,0,2,4,8,12,20,30],BOT=[0,0,0,0,2,4,6,10,15];
function pts(b){const t=sc(b[0]),m=sc(b[1]),o=sc(b[2]);if(t>m||m>o)return null;const tk=kindOf(t),tr=Math.floor((t%F5)/15**4),mk=kindOf(m),ok=kindOf(o);
 return {p:(tk===1?Math.max(0,tr-5):tk===3?tr+8:0)+(mk===8&&m%F5>=14*15**4?50:MID[mk])+(ok===8&&o%F5>=14*15**4?25:BOT[ok]),fan:tk===3||(tk===1&&tr>=12)}}
// heuristic strength of a partial row on a 0..8 scale, and pay
function pot(row,size){const n=row.length,L=size-n;if(!n)return size===5?1.7:0.55;const s=sc(row),k=kindOf(s);
 if(!L){return k+Math.floor((s%F5)/15**3)/225}
 const top=Math.floor((s%F5)/15**4);let e=k+top/16;
 if(size===3)return k===0?e+0.12*L+(L===2?0.1:0):e+0.05;
 if(k===0)e+=0.32*L;else if(k===1)e+=0.42*L;else if(k===2)e+=0.75;else if(k===3)e+=0.5*L;
 let fl=true;for(const c of row)if(su(c)!==su(row[0]))fl=false;
 if(fl&&n>=2){const p=n===2?.1:n===3?(L===2?.33:0):.45;e+=p*(5.6-e)}
 if(k===0&&n>=3){let lo=15,hi=0;for(const c of row){const r=rk(c);lo=Math.min(lo,r);hi=Math.max(hi,r)}if(hi-lo<=4)e+=(n===3?.2:.35)*(4.5-e)*(fl?.5:1)}
 return e}
const sig=x=>1/(1+Math.exp(x));
function H(b){const t=pot(b[0],3),m=pot(b[1],5),o=pot(b[2],5),free=13-b[0].length-b[1].length-b[2].length;
 const w=0.12+0.085*free; let ok=sig((t-m)/w)*sig((m-o)/w);
 const tr=(t%1)*16; let pay=(t>=1&&t<2?Math.max(0,tr-5):t>=3?tr+8:0); if(t>=1&&t<2&&tr>=12)pay+=7;
 pay+= m>=3?MID[Math.min(8,Math.floor(m))]+1:Math.max(0,(m-2)*2); pay+= o>=4?BOT[Math.min(8,Math.floor(o))]+1:Math.max(0,(o-2)*1);
 return ok*(pay+CARE+3)}
const isEnd=(b,turn)=>turn>0&&13-cntb(b)<=2;
function lim(turn,placed,n){if(!turn)return[Math.min(5,n),3];const m=Math.min(2,n,13-placed);return[m,m]}
function cands(b,now,most,least,keep){const out=[],n=now.length,sz=[3-b[0].length,5-b[1].length,5-b[2].length];const nb=[b[0].slice(),b[1].slice(),b[2].slice()];
 const go=(i,d)=>{if(d+(n-i)<least)return;if(i===n){const h=H(nb);if(out.length<keep||h>out[out.length-1].h){const o={h,b:[nb[0].slice(),nb[1].slice(),nb[2].slice()]};let j=out.length;while(j&&out[j-1].h<h)j--;out.splice(j,0,o);if(out.length>keep)out.pop()}return}
  if(d<most)for(let r=0;r<3;r++)if(sz[r]){sz[r]--;nb[r].push(now[i]);go(i+1,d+1);nb[r].pop();sz[r]++}
  go(i+1,d)};go(0,0);return out}
const cntb=b=>b[0].length+b[1].length+b[2].length;
let lastHand=false;
const term=b=>{const q=pts(b);return q?q.p+CARE+(q.fan&&!lastHand?8:0):0};
function roll(b,turn,fut){ // plays turns after `turn` with H; fut: list of arrays
 for(let t=turn+1;t<6;t++){const now=fut[t],[m,l]=lim(t,cntb(b),now.length),E=isEnd(b,t);const c=cands(b,now,m,l,E?6:1);if(E){let best=0;for(const x of c)best=Math.max(best,term(x.b));return best}b=c[0].b}
 return term(b)}
function futures(seen,turn,known,k){const pool=[];for(let c=0;c<52;c++)if(!seen.has(c))pool.push(c);const all=[];for(let i=0;i<k;i++){const f=[];let j=0;for(let t=turn+1;t<6;t++){if(known[t]){f[t]=known[t];continue}f[t]=[];for(let q=0;q<3;q++){const z=j+ri(pool.length-j);[pool[j],pool[z]]=[pool[z],pool[j]];f[t].push(pool[j++])}}all.push(f)}return all}
function decide(b,now,turn,seen,known={},k=R,keep=5){const [m,l]=lim(turn,cntb(b),now.length);const E=isEnd(b,turn),c=cands(b,now,m,l,E?200:turn?keep:keep*2);
 if(E){let best=null;for(const x of c){x.v=term(x.b);if(!best||x.v>best.v)best=x}return best}
 const f=futures(seen,turn,known,k);let best=null;for(const x of c){let s=0;for(const q of f)s+=roll(x.b,turn,q);x.v=s/k;if(!best||x.v>best.v)best=x}return best}
const used={};
function hand(fan,held){ // returns {p,foul,fan}
 const deck=[...Array(52).keys()];for(let i=51;i>0;i--){const j=ri(i+1);[deck[i],deck[j]]=[deck[j],deck[i]]}
 if(fan){const cards=deck.slice(0,14).map(str),q=bestBoard(cards);return{p:Math.round(q.points),foul:false,fan:false,fantasy:true}}
 let b=[[],[],[]],pos=0,turn=0;const seen=new Set();const known={};let out=[],prev=null;let now=deck.slice(0,5);pos=5;now.forEach(c=>seen.add(c));
 const gap=lastHand?0.5:2.5;
 for(;;){let d=decide(b,now,turn,seen,known);
  for(let tries=0;held.length&&tries<2;tries++){let done=false;
   for(const card of [...held]){
    if(card==='fresh'){let s=0;const pool=deck.slice(pos).filter(c=>!seen.has(c));for(let i=0;i<5;i++){const n=now.map(()=>pool.splice(ri(pool.length),1)[0]);s+=decide(b,n,turn,new Set([...seen,...n]),known,Math.max(6,R>>1),3).v}
      if(s/5-d.v>gap){const n=[];while(n.length<now.length){const c=deck[pos++];if(!seen.has(c))n.push(c)}now=n;n.forEach(c=>seen.add(c));done=true}}
    else if(card==='found'&&turn&&out.length){let bst=null;for(const c of out){const e=decide(b,[...now,c],turn,seen,known);if(!bst||e.v>bst.e.v)bst={c,e}}if(bst.e.v-d.v>gap){now=[...now,bst.c];out=out.filter(c=>c!==bst.c);done=true}}
    else if(card==='slip'&&turn){let bst=null;const sz=[3,5,5];const L=[];for(let r=0;r<3;r++)for(const c of b[r])for(let q=0;q<3;q++)if(q!==r&&b[q].length<sz[q]){const nb=b.map((x,i)=>i===r?x.filter(y=>y!==c):i===q?[...x,c]:x);L.push({nb,h:cands(nb,now,...lim(turn,cntb(nb),now.length),1)[0].h})}L.sort((a,z)=>z.h-a.h);for(const x of L.slice(0,4)){const e=decide(x.nb,now,turn,seen,known);if(!bst||e.v>bst.e.v)bst={x,e}}if(bst&&bst.e.v-d.v>gap){b=bst.x.nb;done=true}}
    else if(card==='rewind'&&prev){const later=now.filter(c=>!prev.now.includes(c)),e=decide(prev.b,prev.now,turn-1,seen,{...known,[turn]:later});if(e.v-d.v>gap){known[turn]=later;turn--;b=prev.b;now=prev.now;out=prev.out;prev=null;done=true}}
    if(done){held.splice(held.indexOf(card),1);used[card]=(used[card]||0)+1;d=decide(b,now,turn,seen,known);break}
   }if(!done)break}
  prev={b,now,out};out=[...out,...now.filter(c=>!d.b.some(r=>r.includes(c)))];b=d.b;
  if(cntb(b)===13)break;turn++;now=known[turn];delete known[turn];if(!now){now=[];while(now.length<3){const c=deck[pos++];if(!seen.has(c))now.push(c)}}now.forEach(c=>seen.add(c))}
 const rows=b.map(r=>r.map(str));if(cntb(b)!==13)throw Error('count '+cntb(b));const foul=isFoul(rows),q=pts(b);if(foul!==(q===null))throw Error('foul differs '+rows);
 if(!foul){const p=rowBonuses(rows).reduce((a,c)=>a+c,0);if(p!==q.p)throw Error('pts '+rows+p+' '+q.p)}
 return{p:q?q.p:0,foul,fan:!!q?.fan}}
const res=[];const ORDER={rewind:0,fresh:1,found:2,slip:3};
for(let r=0;r<RUNS;r++){let tot=0,st=0,fan=false,passed=0;const held=[],after=[],raw=[],fouls=[];let fh=0;
 for(let h=0;h<10;h++){lastHand=h===9;const q=hand(fan,held);fan=q.fan;if(q.fantasy)fh++;fouls.push(q.foul);st=q.foul?0:st+1;tot+=q.p+streakPays(st);raw.push(q.p);after.push(tot);
  if(SPEC&&h<9)while(passed<3&&tot>=MARKS[passed]){passed++;const o=offer('opensleeve',17,ri)[ri(3)];if(o){held.push(o);if(held.length>2){held.sort((a,b)=>ORDER[a]-ORDER[b]);held.pop()}}}}
 res.push({after,fouls:fouls.filter(Boolean).length,raw,fh})}
const mid=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]},pc=x=>Math.round(x*100)+'%',end=res.map(r=>r.after[9]).sort((a,b)=>a-b);
console.log(`${who}, ${RUNS} runs, marks ${marks}: fouls ${pc(res.reduce((n,r)=>n+r.fouls,0)/RUNS/10)}, ${(res.reduce((n,r)=>n+r.raw.reduce((a,b)=>a+b,0),0)/RUNS/10).toFixed(1)} points a hand, run ${mid(end)} (${end[Math.floor(RUNS*.1)]} to ${end[Math.floor(RUNS*.9)]})`);
console.log('median after each hand:',...Array.from({length:10},(_,h)=>mid(res.map(r=>r.after[h]))));
for(const m of MARKS){const at=res.map(r=>{const h=r.after.slice(0,9).findIndex(t=>t>=m);return h<0?99:h+1});console.log(`${m}: median hand ${mid(at)===99?'never':mid(at)}, in ${pc(at.filter(h=>h<99).length/RUNS)} of runs before the last hand`)}
console.log('cards played a run:',Object.fromEntries(Object.entries(used).map(([k,n])=>[k,+(n/RUNS).toFixed(2)])));
