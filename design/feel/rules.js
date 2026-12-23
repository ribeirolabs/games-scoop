// ---------- the rules
const RANKS = '23456789TJQKA', SUITS = 'shdc';
const DECK = [...SUITS].flatMap(s => [...RANKS].map(r => r + s));
const val = c => RANKS.indexOf(c[0]) + 2;
// One number per hand: higher wins. Works for 3 and 5 cards.
function score(cs) {
  const n = {}; for (const c of cs) n[val(c)] = (n[val(c)] || 0) + 1;
  const g = Object.entries(n).map(([v, k]) => [k, +v]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  let kind = g[0][0] === 4 ? 7 : g[0][0] === 3 ? (g[1] && g[1][0] === 2 ? 6 : 3) : g[0][0] === 2 ? (g[1][0] === 2 ? 2 : 1) : 0;
  let v = g.map(x => x[1]);
  if (cs.length === 5 && !kind) {
    const flush = cs.every(c => c[1] === cs[0][1]);
    let str = v[0] - v[4] === 4;
    if (v.join() === '14,5,4,3,2') { str = true; v = [5, 4, 3, 2, 1]; }
    kind = str && flush ? 8 : flush ? 5 : str ? 4 : 0;
  }
  let s = kind; for (let i = 0; i < 5; i++) s = s * 15 + (v[i] || 0);
  return s;
}
const NAMES = { 2: 'twos', 3: 'threes', 4: 'fours', 5: 'fives', 6: 'sixes', 7: 'sevens', 8: 'eights', 9: 'nines', 10: 'tens', 11: 'jacks', 12: 'queens', 13: 'kings', 14: 'aces' };
const ONE = { 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
function handName(cs) {
  const k = Math.floor(score(cs) / 15 ** 5), n = {}; for (const c of cs) n[val(c)] = (n[val(c)] || 0) + 1;
  const g = Object.entries(n).map(([v, q]) => [q, +v]).sort((a, b) => b[0] - a[0] || b[1] - a[1]), a = g[0][1];
  return [`${ONE[a] || a} high`, `Pair of ${NAMES[a]}`, 'Two pairs', `Three ${NAMES[a]}`, 'Straight', 'Flush', 'Full house', `Four ${NAMES[a]}`, 'Straight flush'][k];
}
// Which cards make the hand (the ones that jump when it scores)
function makers(cs) {
  const k = Math.floor(score(cs) / 15 ** 5), n = {}; for (const c of cs) n[val(c)] = (n[val(c)] || 0) + 1;
  if (k >= 4 && k !== 7) return cs.map((_, i) => i);
  if (!k) return [cs.map(val).indexOf(Math.max(...cs.map(val)))];
  return cs.map((c, i) => n[val(c)] > 1 ? i : -1).filter(i => i >= 0);
}
const pick = (a, k) => k === 0 ? [[]] : a.length < k ? [] : [...pick(a.slice(1), k - 1).map(x => [a[0], ...x]), ...pick(a.slice(1), k)];
const tidy = cs => { const n = {}; for (const c of cs) n[val(c)] = (n[val(c)] || 0) + 1; return [...cs].sort((a, b) => n[val(b)] - n[val(a)] || val(b) - val(a)); };
// A decent arrangement: strongest bottom, then strongest middle that leaves a legal top.
function arrange(h) {
  const five = pick(h, 5).map(x => [score(x), x]).sort((a, b) => b[0] - a[0]);
  for (const [sb, b] of five) {
    const rest = h.filter(c => !b.includes(c));
    const mids = pick(rest, 5).map(x => [score(x), x]).filter(x => x[0] <= sb).sort((a, c) => c[0] - a[0]);
    for (const [sm, m] of mids) { const t = rest.filter(c => !m.includes(c)); if (score(t) <= sm) return [tidy(t), tidy(m), tidy(b)]; }
  }
}
// Extra points for strong hands. row: 0 top, 1 middle, 2 bottom
function bonus(cs, row) {
  const k = Math.floor(score(cs) / 15 ** 5), v = val(tidy(cs)[0]);
  if (row === 0) return k === 3 ? v + 8 : k === 1 && v >= 6 ? v - 5 : 0;
  const royal = k === 8 && cs.some(c => c[0] === 'A') && cs.some(c => c[0] === 'K');
  return row === 1 ? (royal ? 50 : [0, 0, 0, 2, 4, 8, 12, 20, 30][k]) : (royal ? 25 : [0, 0, 0, 0, 2, 4, 6, 10, 15][k]);
}
