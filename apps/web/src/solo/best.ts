import { evaluate, rankOf, RANKS, sortHand, suitOf, type Card } from 'poker-hands';
import { BONUSES, isFoul, rowBonus, type Rows } from '@scoop/rules';

/** The best a deal could have done. Only ever shown after the hand. */
export interface Best {
  points: number;
  /** One board, or two. */
  boards: Rows[];
  /** False when a better one was not ruled out. The screen must say so. */
  exact: boolean;
}

export const findBest = (dealt: readonly Card[]): Best => (dealt.length === 26 ? bestTwoBoards(dealt) : bestBoard(dealt));

/** Every way to lay 13 cards out: 72,072 of them. */
export function bestBoard(dealt: readonly Card[]): Best {
  if (dealt.length !== 13) throw new RangeError(`Needs 13 cards, got ${dealt.length}`);
  const all = (1 << 13) - 1;
  const strength = new Int32Array(all + 1), middle = new Uint8Array(all + 1), bottom = new Uint8Array(all + 1), top = new Uint8Array(all + 1);
  const fives: number[] = [];
  eachSubset(13, 5, (m) => {
    const cards = pick(dealt, m);
    strength[m] = evaluate(cards).score;
    middle[m] = rowBonus(cards, 1);
    bottom[m] = rowBonus(cards, 2);
    fives.push(m);
  });
  eachSubset(13, 3, (m) => {
    const cards = pick(dealt, m);
    strength[m] = evaluate(cards).score;
    top[m] = rowBonus(cards, 0);
  });
  // Between equal totals, keep the strongest rows. It looks less odd.
  let best = -1, b0 = 0, m0 = 0;
  for (const b of fives) for (const m of fives) {
    if (b & m || strength[m]! > strength[b]!) continue;
    const t = all ^ b ^ m;
    if (strength[t]! > strength[m]!) continue;
    const points = top[t]! + middle[m]! + bottom[b]!;
    if (points > best || (points === best && (strength[b]! > strength[b0]! || (b === b0 && strength[m]! > strength[m0]!)))) [best, b0, m0] = [points, b, m];
  }
  return { points: best, boards: [[all ^ b0 ^ m0, m0, b0].map((m) => sortHand(pick(dealt, m))) as Rows], exact: true };
}

/**
 * 26 cards on two boards. Far too many ways to try them all, so this leans on two facts.
 *  - Only straights and better pay on a five-card row, apart from three of a kind in the middle (+2). Call those hands
 *    strong. There are only hundreds of them in 26 cards.
 *  - A strong middle beats any top, so once all four long rows are strong the tops are free to be anything.
 * It goes through the choices from most to least promising and stops where even perfect tops could not beat what it has.
 */
export function bestTwoBoards(dealt: readonly Card[]): Best {
  if (dealt.length !== 26) throw new RangeError(`Needs 26 cards, got ${dealt.length}`);
  const all = (1 << 26) - 1;
  const strong = strongHands(dealt);
  const tops = topBound(dealt), allTops = tops(all);
  const three = BONUSES.middle['three-of-a-kind'] ?? 0;
  const n = strong.length;

  let best = -1, boards: Rows[] = [], exact = true;
  const keep = (points: number, rows: number[][]) => {
    best = points;
    boards = rows.map((r) => r.map((m) => sortHand(pick(dealt, m))) as Rows);
  };

  // Every bottom and middle that can share a board, best first. The same ten cards only count once.
  const seen = new Map<number, number>();
  const pairs: { m: number; v: number; u: number; bottom: number; middle: number }[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const b = strong[i]!, m = strong[j]!;
    if (b.mask & m.mask || m.score > b.score) continue;
    const mask = b.mask | m.mask, v = b.bottom + m.middle, at = seen.get(mask);
    if (at === undefined) {
      seen.set(mask, pairs.length);
      pairs.push({ m: mask, v, u: 0, bottom: b.mask, middle: m.mask });
    } else if (v > pairs[at]!.v) pairs[at] = { m: mask, v, u: 0, bottom: b.mask, middle: m.mask };
  }
  for (const p of pairs) p.u = tops(all ^ p.m);
  pairs.sort((a, b) => b.v - a.v || b.u - a.u);
  const masks = Int32Array.from(pairs, (p) => p.m), values = Int32Array.from(pairs, (p) => p.v), frees = Int32Array.from(pairs, (p) => p.u), count = pairs.length;

  /** Where the next lower value starts. */
  const nextValue = new Int32Array(count);
  for (let i = count - 1; i >= 0; i--) nextValue[i] = i + 1 < count && values[i + 1] === values[i] ? nextValue[i + 1]! : i + 1;

  const tryPairs = (i: number, j: number) => {
    const p = pairs[i]!, q = pairs[j]!, rest = all ^ p.m ^ q.m, points = p.v + q.v + tops(rest);
    if (points <= best) return;
    const [t1, t2] = splitTops(dealt, rest);
    keep(points, [[t1, p.middle, p.bottom], [t2, q.middle, q.bottom]]);
  };
  // A good answer early rules out most of the rest.
  const promising = pairs.map((_, i) => i).sort((a, b) => values[b]! + frees[b]! - values[a]! - frees[a]!).slice(0, 300);
  for (const i of promising) for (const j of promising) if (!(masks[i]! & masks[j]!)) tryPairs(i, j);

  // Four strong rows.
  for (let i = 0; i < count; i++) {
    const p = pairs[i]!;
    if (2 * p.v + allTops <= best) break;
    for (let j = i + 1; j < count; ) {
      const so = p.v + values[j]!;
      if (so + p.u <= best) break;
      // Within one value the free tops only get worse, so the rest of it can go too.
      if (so + frees[j]! <= best) { j = nextValue[j]!; continue; }
      if (!(p.m & masks[j]!)) tryPairs(i, j);
      j++;
    }
  }

  const byBottom = [...strong].sort((a, b) => b.bottom - a.bottom), topBottom = byBottom[0]?.bottom ?? 0;
  const overWeakMiddle = weakTopBound(dealt, 1), onWeakBoard = weakTopBound(dealt, 2);
  const score = memo((m) => evaluate(pick(dealt, m)).score);
  const topPay = memo((m) => rowBonus(pick(dealt, m), 0));
  const middlePay = memo((m) => rowBonus(pick(dealt, m), 1));
  const subsets = (of: number, size: number) => {
    const bits: number[] = [], out: number[] = [];
    for (let i = 0; i < 26; i++) if (of & (1 << i)) bits.push(1 << i);
    eachSubset(bits.length, size, (m) => {
      let x = 0;
      for (let i = 0; i < bits.length; i++) if (m & (1 << i)) x |= bits[i]!;
      out.push(x);
    });
    return out;
  };
  /** The top rows of `rest`, best first. */
  const everyTop = Int32Array.from(subsets(all, 3).sort((a, b) => topPay(b) - topPay(a)));
  const topsOf = (rest: number) => everyTop.filter((t) => !(t & ~rest));

  // Three strong rows: a full board, a bottom, and a weak middle that has to hold its top.
  for (const p of pairs) {
    if (p.v + topBottom + three + p.u <= best) continue;
    for (const s of byBottom) {
      const so = p.v + s.bottom;
      if (so + three + p.u <= best) break;
      if (p.m & s.mask) continue;
      const rest = all ^ p.m ^ s.mask;
      if (so + three + tops(rest) <= best || so + overWeakMiddle(rest) <= best) continue;
      const choices = topsOf(rest);
      for (const t2 of choices) for (const t1 of choices) {
        if (so + three + topPay(t2) + topPay(t1) <= best) break;
        if (t1 & t2) continue;
        const m2 = rest ^ t1 ^ t2, points = so + middlePay(m2) + topPay(t1) + topPay(t2);
        if (points > best && score(t2) <= score(m2) && score(m2) <= s.score) keep(points, [[t1, p.middle, p.bottom], [t2, m2, s.mask]]);
      }
    }
  }

  // Two strong bottoms over weak middles.
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = byBottom[i]!, b = byBottom[j]!, so = a.bottom + b.bottom;
    if (so + 2 * three + allTops <= best) break;
    if (a.mask & b.mask) continue;
    const rest = all ^ a.mask ^ b.mask;
    if (so + 2 * three + tops(rest) <= best || so + three + overWeakMiddle(rest) <= best) continue;
    const choices = topsOf(rest);
    for (const t1 of choices) for (const t2 of choices) {
      if (so + 2 * three + topPay(t1) + topPay(t2) <= best) break;
      if (t1 & t2) continue;
      for (const m1 of subsets(rest ^ t1 ^ t2, 5)) {
        const m2 = rest ^ t1 ^ t2 ^ m1, points = so + topPay(t1) + topPay(t2) + middlePay(m1) + middlePay(m2);
        if (points > best && score(t1) <= score(m1) && score(m1) <= a.score && score(t2) <= score(m2) && score(m2) <= b.score) keep(points, [[t1, m1, a.mask], [t2, m2, b.mask]]);
      }
    }
  }

  // One full board next to a weak one.
  for (const p of pairs) {
    if (p.v + three + p.u <= best) continue;
    if (p.v + onWeakBoard(all ^ p.m) <= best) continue;
    const rest = all ^ p.m, choices = topsOf(rest);
    for (const t2 of choices) for (const t1 of choices) {
      if (p.v + three + topPay(t1) + topPay(t2) <= best) break;
      if (t1 & t2) continue;
      for (const m2 of subsets(rest ^ t1 ^ t2, 5)) {
        const b2 = rest ^ t1 ^ t2 ^ m2, points = p.v + topPay(t1) + topPay(t2) + middlePay(m2);
        if (points > best && score(t2) <= score(m2) && score(m2) <= score(b2)) keep(points, [[t1, p.middle, p.bottom], [t2, m2, b2]]);
      }
    }
  }

  // One strong row, or none. Never seen to be the best, so it is only ruled out, not searched.
  if (onWeakBoard(all) + three > best || strong.some((s) => s.bottom + three + onWeakBoard(all ^ s.mask) > best)) exact = false;
  if (boards.some(isFoul)) throw new Error('The best arrangement came out a foul');
  return { points: best, boards, exact };
}

interface Strong { mask: number; score: number; middle: number; bottom: number }

/** Every straight or better among the cards. */
function strongHands(dealt: readonly Card[]): Strong[] {
  const rank = dealt.map((c) => RANKS.indexOf(rankOf(c))), suit = dealt.map(suitOf), n = dealt.length, out: Strong[] = [];
  const RUNS = new Set([0b1000000001111, ...Array.from({ length: 9 }, (_, i) => 0b11111 << i)]);
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
    const ranks = (1 << rank[a]!) | (1 << rank[b]!) | (1 << rank[c]!) | (1 << rank[d]!) | (1 << rank[e]!), kinds = bits(ranks);
    const flush = suit[a] === suit[b] && suit[b] === suit[c] && suit[c] === suit[d] && suit[d] === suit[e];
    // Two different ranks in five cards is always a full house or four of a kind.
    if (!(flush || kinds === 2 || (kinds === 5 && RUNS.has(ranks)))) continue;
    const cards = [dealt[a]!, dealt[b]!, dealt[c]!, dealt[d]!, dealt[e]!];
    out.push({ mask: (1 << a) | (1 << b) | (1 << c) | (1 << d) | (1 << e), score: evaluate(cards).score, middle: rowBonus(cards, 1), bottom: rowBonus(cards, 2) });
  }
  return out;
}

/** The most two top rows could pay from a set of cards, ignoring what is under them. With six cards it is exactly what they pay. */
function topBound(dealt: readonly Card[]): (mask: number) => number {
  const ofRank = RANKS.map((r) => dealt.reduce((m, c, i) => (rankOf(c) === r ? m | (1 << i) : m), 0));
  const pair = RANKS.map((_, i) => BONUSES.topPair[i + 2] ?? 0), three = RANKS.map((_, i) => BONUSES.topThree[i + 2] ?? 0);
  return (mask) => {
    let first = 0, second = 0;
    const add = (v: number) => {
      if (v > first) { second = first; first = v; } else if (v > second) second = v;
    };
    let twice = 0;
    for (let r = 12; r >= 0; r--) {
      const c = bits(ofRank[r]! & mask);
      if (c >= 3) add(three[r]!);
      else if (c === 2) add(pair[r]!);
      if (c === 4) twice = Math.max(twice, 2 * pair[r]!);
    }
    return Math.max(first + second, twice);
  };
}

/**
 * The most two tops and one weak middle could pay, when one of the tops sits on that middle. Three of a kind on that top
 * needs a higher three in the middle. With `threes` at 2 the bottom under it is weak too, so it needs a higher one again.
 */
function weakTopBound(dealt: readonly Card[], threes: 1 | 2): (mask: number) => number {
  const ofRank = RANKS.map((r) => dealt.reduce((m, c, i) => (rankOf(c) === r ? m | (1 << i) : m), 0));
  const middle = BONUSES.middle['three-of-a-kind'] ?? 0, counts = new Uint8Array(13);
  const pay = [2, 3].map((size) => RANKS.map((_, i) => (size === 3 ? BONUSES.topThree : BONUSES.topPair)[i + 2] ?? 0));
  return (mask) => {
    let all = 0, most = 0;
    for (let r = 0; r < 13; r++) if ((counts[r] = bits(ofRank[r]! & mask)) >= 3) all++;
    /** `r` is the rank on the weak board's top, -1 for one that pays nothing. */
    const top = (r: number, size: number, others: number) => {
      let free = 0;
      for (let q = 0; q < 13; q++) {
        const left = counts[q]! - (q === r ? size : 0);
        if (left >= 2) free = Math.max(free, pay[left >= 3 ? 1 : 0]![q]!);
      }
      most = Math.max(most, free + (r < 0 ? 0 : pay[size - 2]![r]!) + (others >= threes ? middle : 0));
    };
    top(-1, 0, all);
    let above = 0;
    for (let r = 12; r >= 0; r--) {
      const three = counts[r]! >= 3;
      if (counts[r]! >= 2) top(r, 2, all - (three ? 1 : 0));
      if (three && above >= threes) top(r, 3, above);
      if (three) above++;
    }
    return most;
  };
}

/** Six cards into the two tops that pay the most. */
function splitTops(dealt: readonly Card[], rest: number): [number, number] {
  const at: number[] = [];
  for (let i = 0; i < 26; i++) if (rest & (1 << i)) at.push(1 << i);
  let best = -1, out: [number, number] = [0, 0];
  eachSubset(6, 3, (m) => {
    const one = at.reduce((x, bit, i) => (m & (1 << i) ? x | bit : x), 0), two = rest ^ one;
    const points = rowBonus(pick(dealt, one), 0) + rowBonus(pick(dealt, two), 0);
    if (points > best) [best, out] = [points, [one, two]];
  });
  return out;
}

const pick = (cards: readonly Card[], mask: number): Card[] => cards.filter((_, i) => mask & (1 << i));

function bits(v: number): number {
  v -= (v >> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >> 2) & 0x33333333);
  return (((v + (v >> 4)) & 0x0f0f0f0f) * 0x01010101) >> 24;
}

function eachSubset(n: number, size: number, visit: (mask: number) => void): void {
  const go = (from: number, left: number, mask: number) => {
    if (!left) return visit(mask);
    for (let i = from; i <= n - left; i++) go(i + 1, left - 1, mask | (1 << i));
  };
  go(0, size, 0);
}

function memo(make: (mask: number) => number): (mask: number) => number {
  const known = new Map<number, number>();
  return (mask) => {
    let v = known.get(mask);
    if (v === undefined) known.set(mask, (v = make(mask)));
    return v;
  };
}
