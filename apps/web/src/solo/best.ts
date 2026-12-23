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

/** `boards` is how many hands were being played with these cards. Each takes 13, and any left over stay out. */
export const findBest = (dealt: readonly Card[], boards: number): Best => (boards === 2 ? bestTwoBoards(dealt) : bestBoard(dealt));

/**
 * One board from 13 to 17 cards. With 17 there are 171 million ways, but only 6,188 different fives and 680 threes.
 * So it goes through every middle and bottom that can share a board, strongest first, and looks the top up: the best three
 * of the cards those two leave. It skips a pair only when the best top that middle can hold would not make it pay more.
 */
export function bestBoard(dealt: readonly Card[]): Best {
  const n = dealt.length, all = 2 ** n - 1;
  if (n < 13 || n > 17) throw new RangeError(`Needs 13 to 17 cards, got ${n}`);
  const fives = rowsOf(dealt, 5), tops = rowsOf(dealt, 3);
  const strength = Int32Array.from(fives, (f) => f.score), masks = Int32Array.from(fives, (f) => f.mask);
  const middle = Int32Array.from(fives, (f) => rowBonus(f.cards, 1)), bottom = Int32Array.from(fives, (f) => rowBonus(f.cards, 2));
  const pay = new Map(tops.map((t) => [t, rowBonus(t.cards, 0)]));
  tops.sort((a, b) => pay.get(b)! - pay.get(a)! || b.score - a.score);
  const topMask = Int32Array.from(tops, (t) => t.mask), topPay = Int32Array.from(tops, (t) => pay.get(t)!), topScore = Int32Array.from(tops, (t) => t.score);
  /** The first top on the list that each middle may have over it, and the most the two could pay together. */
  const fits = strength.map((s) => topScore.findIndex((t) => t <= s)), bound = middle.map((pays, m) => (fits[m]! < 0 ? -99 : pays + topPay[fits[m]!]!));
  /** The same for everything from here on down the list. */
  const boundFrom = Int32Array.from(bound);
  for (let i = bound.length - 2; i >= 0; i--) boundFrom[i] = Math.max(bound[i]!, boundFrom[i + 1]!);

  let best = -1, b0 = 0, m0 = 0, t0 = 0;
  for (let b = 0; b < masks.length; b++) for (let m = b + 1; m < masks.length; m++) {
    // Between equal totals, keep the strongest rows. It looks less odd.
    const enough = strength[b] === strength[b0] ? best : best + 1;
    if (bottom[b]! + boundFrom[m]! < enough) break;
    if (masks[b]! & masks[m]! || bottom[b]! + bound[m]! < enough) continue;
    const rest = all ^ masks[b]! ^ masks[m]!;
    let t = fits[m]!;
    while (t < topMask.length && (topMask[t]! & ~rest || topScore[t]! > strength[m]!)) t++;
    if (t === topMask.length) continue;
    const points = bottom[b]! + middle[m]! + topPay[t]!;
    if (points > best || (points === best && (strength[b]! - strength[b0]! || strength[m]! - strength[m0]! || topScore[t]! - topScore[t0]!) > 0)) [best, b0, m0, t0] = [points, b, m, t];
  }
  return { points: best, boards: [[tops[t0]!, fives[m0]!, fives[b0]!].map((r) => sortHand(r.cards)) as Rows], exact: true };
}

/** Every row of `size` cards, strongest first. */
function rowsOf(dealt: readonly Card[], size: number): { mask: number; cards: Card[]; score: number }[] {
  const rows: { mask: number; cards: Card[]; score: number }[] = [];
  eachSubset(dealt.length, size, (mask) => {
    const cards = pick(dealt, mask);
    rows.push({ mask, cards, score: evaluate(cards).score });
  });
  return rows.sort((a, b) => b.score - a.score);
}

/** Some of up to 34 cards: the first 17 in `lo`, the others in `hi`. They do not fit in one number that bits can be read from. */
interface Set34 { lo: number; hi: number }
const HALF = 17;
const only = (i: number): Set34 => (i < HALF ? { lo: 1 << i, hi: 0 } : { lo: 0, hi: 1 << (i - HALF) });
const join = (a: Set34, b: Set34): Set34 => ({ lo: a.lo | b.lo, hi: a.hi | b.hi });
const without = (a: Set34, b: Set34): Set34 => ({ lo: a.lo & ~b.lo, hi: a.hi & ~b.hi });
const share = (a: Set34, b: Set34): boolean => !!((a.lo & b.lo) | (a.hi & b.hi));
const holds = (a: Set34, b: Set34): boolean => !((b.lo & ~a.lo) | (b.hi & ~a.hi));
const keyOf = (a: Set34): number => a.lo + a.hi * 2 ** HALF;

/**
 * 26 cards or more on two boards. Far too many ways to try them all, so this leans on two facts.
 *  - Only straights and better pay on a five-card row, apart from three of a kind in the middle (+2). Call those hands
 *    strong. There are hundreds of them in 26 cards, and about two thousand in 34.
 *  - A strong middle beats any top, so once all four long rows are strong the tops are free to be anything.
 * It goes through the choices from most to least promising and stops where even perfect tops could not beat what it has.
 */
export function bestTwoBoards(dealt: readonly Card[]): Best {
  const size = dealt.length;
  if (size < 26 || size > 2 * HALF) throw new RangeError(`Needs 26 to 34 cards, got ${size}`);
  const cardsOf = (s: Set34) => dealt.filter((_, i) => (i < HALF ? s.lo >> i : s.hi >> (i - HALF)) & 1);
  const all = dealt.reduce((s, _, i) => join(s, only(i)), { lo: 0, hi: 0 });
  const strong = strongHands(dealt), n = strong.length;
  const tops = topBound(dealt), allTops = tops(all.lo, all.hi);
  const three = BONUSES.middle['three-of-a-kind'] ?? 0;
  const byBottom = [...strong].sort((a, b) => b.bottom - a.bottom), topBottom = byBottom[0]?.bottom ?? 0;

  let best = -1, boards: Rows[] = [], exact = true;
  const keep = (points: number, rows: Set34[][]) => {
    best = points;
    boards = rows.map((r) => r.map((m) => sortHand(cardsOf(m))) as Rows);
  };
  const score = memo((s) => evaluate(cardsOf(s)).score);
  const topPay = memo((s) => rowBonus(cardsOf(s), 0));
  const middlePay = memo((s) => rowBonus(cardsOf(s), 1));
  /** The top rows of all the cards, best first. */
  const everyTop = subsets(all, 3).sort((a, b) => topPay(b) - topPay(a));
  const topsOf = (rest: Set34) => everyTop.filter((t) => holds(rest, t));

  // Every bottom and middle that can share a board. First only how many pay how much.
  const paying: number[] = [];
  eachPair(strong, (b, m) => { paying[b.bottom + m.middle] = (paying[b.bottom + m.middle] ?? 0) + 1; });
  const topPair = paying.length - 1;
  /** The most a second board could add, whatever its rows. */
  const topOther = Math.max(topPair, topBottom + three);
  /** The boards that pay `least` or more and could still be part of a better answer, best first. The same ten cards only count once. */
  const boardsFrom = (least: number): FullBoard[] => {
    const seen = new Map<number, FullBoard>();
    eachPair(strong, (b, m) => {
      const v = b.bottom + m.middle;
      if (v < least) return;
      const u = tops(all.lo & ~(b.lo | m.lo), all.hi & ~(b.hi | m.hi));
      if (v + u + topOther <= best) return;
      const cards = join(b, m), key = keyOf(cards), at = seen.get(key);
      if (!at) seen.set(key, { ...cards, v, u, bottom: b, middle: m });
      else if (v > at.v) Object.assign(at, { v, bottom: b, middle: m });
    });
    return [...seen.values()].sort((a, b) => b.v - a.v || b.u - a.u);
  };
  const tryPairs = (p: FullBoard, q: FullBoard) => {
    const rest = without(without(all, p), q), points = p.v + q.v + tops(rest.lo, rest.hi);
    if (points <= best) return;
    const [t1, t2] = splitTops(topsOf(rest), topPay);
    keep(points, [[t1, p.middle, p.bottom], [t2, q.middle, q.bottom]]);
  };

  // A good answer early rules out most of the rest, so most boards are never even written down.
  let least = topPair, some = 0;
  while (least > 0 && some < 20000) some += paying[least--] ?? 0;
  const promising = boardsFrom(least).sort((a, b) => b.v + b.u - a.v - a.u);
  for (const p of promising.slice(0, 300)) for (const q of promising) {
    if (p.v + q.v + Math.min(p.u, q.u) <= best) { if (p.v + q.v + q.u <= best) break; } else if (!share(p, q)) tryPairs(p, q);
  }
  const pairs = boardsFrom(best + 1 - allTops - topOther), count = pairs.length;
  const lo = Int32Array.from(pairs, (p) => p.lo), hi = Int32Array.from(pairs, (p) => p.hi), values = Int32Array.from(pairs, (p) => p.v), frees = Int32Array.from(pairs, (p) => p.u);
  /** Where the next lower value starts. */
  const nextValue = new Int32Array(count);
  for (let i = count - 1; i >= 0; i--) nextValue[i] = i + 1 < count && values[i + 1] === values[i] ? nextValue[i + 1]! : i + 1;

  // Four strong rows.
  for (let i = 0; i < count; i++) {
    const p = pairs[i]!;
    if (2 * p.v + allTops <= best) break;
    for (let j = i + 1; j < count; ) {
      const so = p.v + values[j]!;
      if (so + p.u <= best) break;
      // Within one value the free tops only get worse, so the rest of it can go too.
      if (so + frees[j]! <= best) { j = nextValue[j]!; continue; }
      if (!((p.lo & lo[j]!) | (p.hi & hi[j]!))) tryPairs(p, pairs[j]!);
      j++;
    }
  }

  const overWeakMiddle = weakTopBound(dealt, 1), onWeakBoard = weakTopBound(dealt, 2);

  // Three strong rows: a full board, a bottom, and a weak middle that has to hold its top.
  for (const p of pairs) {
    if (p.v + topBottom + three + p.u <= best) continue;
    for (const s of byBottom) {
      const so = p.v + s.bottom;
      if (so + three + p.u <= best) break;
      if (share(p, s)) continue;
      const rest = without(without(all, p), s);
      if (so + three + tops(rest.lo, rest.hi) <= best || so + overWeakMiddle(rest) <= best) continue;
      const choices = topsOf(rest);
      for (const t2 of choices) for (const t1 of choices) {
        if (so + three + topPay(t2) + topPay(t1) <= best) break;
        if (share(t1, t2)) continue;
        for (const m2 of subsets(without(without(rest, t1), t2), 5)) {
          const points = so + middlePay(m2) + topPay(t1) + topPay(t2);
          if (points > best && score(t2) <= score(m2) && score(m2) <= s.score) keep(points, [[t1, p.middle, p.bottom], [t2, m2, s]]);
        }
      }
    }
  }

  // Two strong bottoms over weak middles.
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = byBottom[i]!, b = byBottom[j]!, so = a.bottom + b.bottom;
    if (so + 2 * three + allTops <= best) break;
    if (share(a, b)) continue;
    const rest = without(without(all, a), b);
    if (so + 2 * three + tops(rest.lo, rest.hi) <= best || so + three + overWeakMiddle(rest) <= best) continue;
    const choices = topsOf(rest);
    for (const t1 of choices) for (const t2 of choices) {
      if (so + 2 * three + topPay(t1) + topPay(t2) <= best) break;
      if (share(t1, t2)) continue;
      const left = without(without(rest, t1), t2);
      for (const m1 of subsets(left, 5)) for (const m2 of subsets(without(left, m1), 5)) {
        const points = so + topPay(t1) + topPay(t2) + middlePay(m1) + middlePay(m2);
        if (points > best && score(t1) <= score(m1) && score(m1) <= a.score && score(t2) <= score(m2) && score(m2) <= b.score) keep(points, [[t1, m1, a], [t2, m2, b]]);
      }
    }
  }

  // One full board next to a weak one.
  for (const p of pairs) {
    if (p.v + three + p.u <= best) continue;
    const rest = without(all, p);
    if (p.v + onWeakBoard(rest) <= best) continue;
    const choices = topsOf(rest);
    for (const t2 of choices) for (const t1 of choices) {
      if (p.v + three + topPay(t1) + topPay(t2) <= best) break;
      if (share(t1, t2)) continue;
      const left = without(without(rest, t1), t2);
      for (const m2 of subsets(left, 5)) for (const b2 of subsets(without(left, m2), 5)) {
        const points = p.v + topPay(t1) + topPay(t2) + middlePay(m2);
        if (points > best && score(t2) <= score(m2) && score(m2) <= score(b2)) keep(points, [[t1, p.middle, p.bottom], [t2, m2, b2]]);
      }
    }
  }

  // One strong row, or none. Never seen to be the best, so it is only ruled out, not searched.
  if (onWeakBoard(all) + three > best || strong.some((s) => s.bottom + three + onWeakBoard(without(all, s)) > best)) exact = false;
  if (boards.some(isFoul)) throw new Error('The best arrangement came out a foul');
  return { points: best, boards, exact };
}

interface Strong extends Set34 { score: number; middle: number; bottom: number }
/** A strong bottom and middle. `v` is what they pay, `u` the most the tops of both boards could add. */
interface FullBoard extends Set34 { v: number; u: number; bottom: Strong; middle: Strong }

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
    out.push({ ...[a, b, c, d, e].map(only).reduce(join), score: evaluate(cards).score, middle: rowBonus(cards, 1), bottom: rowBonus(cards, 2) });
  }
  return out;
}

/** Every bottom with every middle that may go over it. */
function eachPair(strong: readonly Strong[], visit: (bottom: Strong, middle: Strong) => void): void {
  for (const b of strong) for (const m of strong) if (m.score <= b.score && !((b.lo & m.lo) | (b.hi & m.hi))) visit(b, m);
}

const ranksOf = (dealt: readonly Card[]): Set34[] => RANKS.map((r) => dealt.reduce((s, c, i) => (rankOf(c) === r ? join(s, only(i)) : s), { lo: 0, hi: 0 }));

/** The most two top rows could pay from a set of cards, ignoring what is under them. With six cards or more it is exactly what they pay. */
function topBound(dealt: readonly Card[]): (lo: number, hi: number) => number {
  const ofRank = ranksOf(dealt), los = ofRank.map((s) => s.lo), his = ofRank.map((s) => s.hi);
  const pair = RANKS.map((_, i) => BONUSES.topPair[i + 2] ?? 0), three = RANKS.map((_, i) => BONUSES.topThree[i + 2] ?? 0);
  return (lo, hi) => {
    let first = 0, second = 0;
    const add = (v: number) => {
      if (v > first) { second = first; first = v; } else if (v > second) second = v;
    };
    let twice = 0;
    for (let r = 12; r >= 0; r--) {
      const c = bits(los[r]! & lo) + bits(his[r]! & hi);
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
function weakTopBound(dealt: readonly Card[], threes: 1 | 2): (of: Set34) => number {
  const ofRank = ranksOf(dealt);
  const middle = BONUSES.middle['three-of-a-kind'] ?? 0, counts = new Uint8Array(13);
  const pay = [2, 3].map((size) => RANKS.map((_, i) => (size === 3 ? BONUSES.topThree : BONUSES.topPair)[i + 2] ?? 0));
  return (of) => {
    let all = 0, most = 0;
    for (let r = 0; r < 13; r++) if ((counts[r] = bits(ofRank[r]!.lo & of.lo) + bits(ofRank[r]!.hi & of.hi)) >= 3) all++;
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

/** The two tops that pay the most and share no card. `tops` come best first. */
function splitTops(tops: readonly Set34[], pay: (top: Set34) => number): [Set34, Set34] {
  let best = -1, out: [Set34, Set34] | null = null;
  for (const a of tops) for (const b of tops) {
    if (pay(a) + pay(b) <= best) break;
    if (!share(a, b)) [best, out] = [pay(a) + pay(b), [a, b]];
  }
  return out!;
}

function subsets(of: Set34, size: number): Set34[] {
  const cards = Array.from({ length: 2 * HALF }, (_, i) => only(i)).filter((c) => share(of, c)), out: Set34[] = [];
  const go = (from: number, left: number, s: Set34) => {
    if (!left) return out.push(s);
    for (let i = from; i <= cards.length - left; i++) go(i + 1, left - 1, join(s, cards[i]!));
  };
  go(0, size, { lo: 0, hi: 0 });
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

function memo(make: (set: Set34) => number): (set: Set34) => number {
  const known = new Map<number, number>();
  return (set) => {
    const key = keyOf(set);
    let v = known.get(key);
    if (v === undefined) known.set(key, (v = make(set)));
    return v;
  };
}
