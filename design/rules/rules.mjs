// Scoop rules, plain JavaScript, no dependencies. Port to TypeScript and share between server and client.
// A card is rank + suit: 'As', 'Td', '2c'. Suits never break ties.
export const RANKS = '23456789TJQKA', SUITS = 'shdc';
export const DECK = [...SUITS].flatMap(s => [...RANKS].map(r => r + s));
export const KINDS = ['high card', 'pair', 'two pairs', 'three of a kind', 'straight', 'flush', 'full house', 'four of a kind', 'straight flush'];
const val = c => RANKS.indexOf(c[0]) + 2;

/** One number per hand, higher wins. 3 or 5 cards. Three cards are only high card, pair or trips. */
export function score(cs) {
  const n = {}; for (const c of cs) n[val(c)] = (n[val(c)] || 0) + 1;
  const g = Object.entries(n).map(([v, k]) => [k, +v]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  let kind = g[0][0] === 4 ? 7 : g[0][0] === 3 ? (g[1] && g[1][0] === 2 ? 6 : 3) : g[0][0] === 2 ? (g[1][0] === 2 ? 2 : 1) : 0;
  let v = g.map(x => x[1]);
  if (cs.length === 5 && !kind) {
    const flush = cs.every(c => c[1] === cs[0][1]);
    let straight = v[0] - v[4] === 4;
    if (v.join() === '14,5,4,3,2') { straight = true; v = [5, 4, 3, 2, 1]; } // A-2-3-4-5 is the lowest straight
    kind = straight && flush ? 8 : flush ? 5 : straight ? 4 : 0;
  }
  let s = kind; for (let i = 0; i < 5; i++) s = s * 15 + (v[i] || 0);
  return s;
}
export const kindOf = cs => Math.floor(score(cs) / 15 ** 5);

/** Bonus for a strong hand. row: 0 top, 1 middle, 2 bottom. */
export function bonus(cs, row) {
  const k = kindOf(cs), counts = {}; for (const c of cs) counts[val(c)] = (counts[val(c)] || 0) + 1;
  const main = +Object.entries(counts).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  if (row === 0) return k === 3 ? main + 8 : k === 1 && main >= 6 ? main - 5 : 0; // 66 +1 ... AA +9, 222 +10 ... AAA +22
  const royal = k === 8 && cs.some(c => c[0] === 'A') && cs.some(c => c[0] === 'K');
  return row === 1 ? (royal ? 50 : [0, 0, 0, 2, 4, 8, 12, 20, 30][k]) : (royal ? 25 : [0, 0, 0, 0, 2, 4, 6, 10, 15][k]);
}

/** rows: [top3, middle5, bottom5]. Equal neighbours are legal. */
export const isFoul = ([top, middle, bottom]) => score(top) > score(middle) || score(middle) > score(bottom);

/**
 * Settle one round. players: [{ rows, foul? }] where foul: true also covers "time ran out with cards in hand" (rows may be null).
 * Returns { points: number[], pairs[i][j]: { rows:[t,m,b], scoop, foul, bonus, total } }. Points always add up to 0.
 */
export function settle(players, { bonuses = true } = {}) {
  const P = players.map(p => { const foul = !!p.foul || isFoul(p.rows); return { rows: p.rows, foul, bonus: foul || !bonuses ? 0 : p.rows.reduce((a, r, i) => a + bonus(r, i), 0) }; });
  const points = P.map(() => 0), pairs = P.map(() => P.map(() => null));
  P.forEach((a, i) => P.forEach((b, j) => {
    if (i === j) return;
    const p = { rows: [0, 0, 0], scoop: 0, foul: 0, bonus: a.bonus - b.bonus, total: 0 };
    if (a.foul || b.foul) p.foul = a.foul && b.foul ? 0 : a.foul ? -6 : 6;
    else { p.rows = a.rows.map((r, k) => Math.sign(score(r) - score(b.rows[k]))); p.scoop = p.rows.every(x => x > 0) ? 3 : p.rows.every(x => x < 0) ? -3 : 0; }
    p.total = p.rows[0] + p.rows[1] + p.rows[2] + p.scoop + p.foul + p.bonus; pairs[i][j] = p; points[i] += p.total;
  }));
  return { points, pairs };
}
