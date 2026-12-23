// node test.mjs
import { settle, bonus } from './rules.mjs';
import { readFileSync } from 'node:fs';
const v = JSON.parse(readFileSync(new URL('./vectors.json', import.meta.url))), row = { top: 0, middle: 1, bottom: 2 }; let bad = 0;
for (const b of v.bonuses) if (bonus(b.cards.split(' '), row[b.row]) !== b.bonus) { bad++; console.log('bonus', b) }
v.rounds.forEach((r, i) => { const got = settle(r.players.map(p => ({ rows: p.rows.map(x => x.split(' ')), foul: p.ranOutOfTime }))).points; if (got.join() !== r.points.join()) { bad++; console.log('round', i, got, r.points) } });
console.log(bad ? bad + ' wrong' : `all ${v.rounds.length} rounds and ${v.bonuses.length} bonuses right`); process.exit(bad ? 1 : 0);
