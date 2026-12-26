/**
 * Plays runs of One hand with special cards, to set the marks: node design/sleeve/marks.ts 15 good 200 35,75,120
 * That is the number of cards, the player, how many runs, and the marks. Prints the hand after which each mark was passed.
 *
 * The players. Both arrange from the best there is, which the game itself finds after a hand.
 *   good    the best arrangement two times in three, otherwise 60 to 95% of its points. Fouls 3 hands in 100.
 *   weaker  25 to 85% of the points. Fouls 12 in 100.
 * Both swap what earns nothing when new cards are worth it on average, double a hand that is well above the usual, and
 * use the rest where it can still work.
 */
import { DECK, evaluate, rankOf, shuffle, type Card } from 'poker-hands';
import { offer, RARITY, rowBonus, SLEEVE, SWAPS, withMore, type Cards, type RowIndex, type Special } from '@scoop/rules';
import { bestBoard, type Best } from '../../apps/web/src/solo/best.ts';

const [, , size = '15', who = 'good', runs = '100', given = ''] = process.argv;
const cards = Number(size) as Cards, marks = given ? given.split(',').map(Number) : [], HANDS = 10, TRIES = 5;
const PLAYERS = { good: { best: 0.65, from: 0.6, to: 0.95, foul: 0.03 }, weaker: { best: 0, from: 0.25, to: 0.85, foul: 0.12 } };
const player = PLAYERS[who as keyof typeof PLAYERS], USUAL = { 13: 8.5, 15: 16, 17: 24 }[cards]!;

/** The cards that earn nothing: left out first, then rows without a bonus, then the odd ones beside a pair or three. */
function idle({ boards }: Best, dealt: readonly Card[]): Card[] {
  const rows = boards[0]!, out = dealt.filter((c) => !rows.flat().includes(c)), odd: Card[] = [], none: Card[] = [];
  rows.forEach((row, r) => {
    const { kind } = evaluate(row), single = (c: Card) => row.filter((d) => rankOf(d) === rankOf(c)).length === 1;
    if (!rowBonus(row, r as RowIndex)) none.push(...row.filter(single));
    else if (kind.includes('pair') || kind.includes('of-a-kind')) odd.push(...row.filter(single));
  });
  return [...out, ...none, ...odd];
}
const swapped = (dealt: readonly Card[], away: readonly Card[], seen: readonly Card[]) => [...dealt.filter((c) => !away.includes(c)), ...shuffle(DECK.filter((c) => !seen.includes(c))).slice(0, away.length)];
const arrange = (best: number): number | null => (Math.random() < player.foul ? null : Math.random() < player.best ? best : Math.round(best * (player.from + Math.random() * (player.to - player.from))));

/** The points after each hand, and the hand after which each mark was passed. */
function run(): { totals: number[]; at: number[] } {
  let held: Special[] = [], total = 0, larger = false;
  const totals: number[] = [], at: number[] = [], use = (s: Special) => { held.splice(held.indexOf(s), 1); };
  for (let hand = 1; hand <= HANDS; hand++) {
    const left = HANDS - hand;
    let dealt: readonly Card[] = shuffle(DECK).slice(0, larger ? withMore(cards) : cards), seen = dealt, best = bestBoard(dealt), double = false;
    larger = false;
    if (held.includes('more') && left) { use('more'); larger = true; }
    if (held.includes('double') && (best.points > USUAL * 1.3 || !left)) { use('double'); double = true; }
    for (const s of held.filter((s) => SWAPS[s])) {
      const away = idle(best, dealt).slice(0, SWAPS[s]);
      if (!away.length) continue;
      const mean = Array.from({ length: TRIES }, () => bestBoard(swapped(dealt, away, seen)).points).reduce((a, b) => a + b) / TRIES;
      if (mean - best.points < (left < held.length ? 0.5 : 1 + away.length)) continue;
      use(s);
      dealt = swapped(dealt, away, seen);
      seen = [...new Set([...seen, ...dealt])];
      best = bestBoard(dealt);
    }
    let made = arrange(best.points);
    if (made === null && held.includes('doubt')) { use('doubt'); made = arrange(best.points); }
    // The result says how much there was.
    if (held.includes('look') && best.points - (made ?? 0) >= (left ? 6 : 1)) { use('look'); made = best.points; }
    total += made === null ? (double ? -SLEEVE.foul : 0) : made * (double ? SLEEVE.times : 1);
    totals.push(total);
    while (left && at.length < marks.length && total >= marks[at.length]!) {
      at.push(hand);
      const won = offer('sleeve', cards)[Math.floor(Math.random() * SLEEVE.offered)];
      // With two in the corner the commonest one goes.
      if (won) held = [...held, won].sort((a, b) => SLEEVE.often[RARITY[a]] - SLEEVE.often[RARITY[b]]).slice(0, SLEEVE.held);
    }
  }
  return { totals, at };
}

const all = Array.from({ length: Number(runs) }, run), middle = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)] ?? null;
console.log(JSON.stringify({
  cards, who, runs: all.length, marks,
  after: Array.from({ length: HANDS }, (_, i) => middle(all.map((r) => r.totals[i]!))),
  passed: marks.map((mark, i) => { const at = all.flatMap((r) => r.at[i] ?? []); return { mark, middle: middle(at), mean: +(at.reduce((a, b) => a + b, 0) / at.length).toFixed(1), share: +(at.length / all.length).toFixed(2) }; }),
}));
