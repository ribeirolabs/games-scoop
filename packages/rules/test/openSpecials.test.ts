import { DECK, shuffle, type Card } from 'poker-hands';
import { describe, expect, it } from 'vitest';
import {
  dealtIn, emptySpots, freshDeal, isLegalTurn, leftOut, OPEN_TURNS, placedCount, planAfter, rewind, slip, SPOT_COUNT, takeBack, turnOf, turnsIn, turnsOf, type OpenHandNow, type Spots,
} from '../src/index.ts';

const plan = OPEN_TURNS.pineapple;
/** Pseudo-random and the same each time. */
const chance = (seed: number) => (n: number) => { seed = (seed * 1664525 + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * n); };
const start = (dealt: readonly Card[] = DECK.slice(0, 20)): OpenHandNow => ({ dealt, spots: emptySpots(), turn: 0, moves: [] });
const now = (at: OpenHandNow) => turnOf(at, plan).now;
/** Puts the first `n` cards of the turn in the first free spots. */
const put = (at: OpenHandNow, n: number): OpenHandNow => {
  const spots: Spots = [...at.spots];
  for (const c of now(at).slice(0, n)) spots[spots.indexOf(null)] = c;
  return { ...at, spots };
};
/** Ends the turn, which has to be allowed. */
const end = (at: OpenHandNow): OpenHandNow => {
  const turn = turnOf(at, plan), before = at.spots.map((c) => (c && turn.now.includes(c) ? null : c));
  expect(isLegalTurn(at.spots, before, turn, true)).toBe(true);
  return { ...at, turn: at.turn + 1 };
};
const play = (at: OpenHandNow, ...counts: number[]) => counts.reduce((a, n) => end(put(a, n)), at);
const asks = (at: OpenHandNow) => { const { now, place, least } = turnOf(at, plan); return [now.length, least, place]; };

describe('Slip', () => {
  it('moves a card of an earlier turn to a free spot, and nothing else', () => {
    const at = put(play(start(), 5), 1), next = slip(at, plan, at.spots[0]!, 12)!;
    expect(next).toEqual({ ...at, spots: at.spots.with(0, null).with(12, at.spots[0]!) });
    expect(asks(next)).toEqual(asks(at));
  });
  it('does not take a card of this turn, one in the hand, or a spot that is taken', () => {
    const at = put(play(start(), 5), 1);
    for (const [card, spot] of [[at.spots[5]!, 12], [now(at)[2]!, 12], [at.spots[0]!, 1], [at.spots[0]!, 5], [at.spots[0]!, 0], [at.spots[0]!, 13]] as const) expect(slip(at, plan, card, spot)).toBeNull();
    expect(slip(put(start(), 2), plan, start().dealt[0]!, 12)).toBeNull();
  });
});

describe('Lost and found', () => {
  it('brings one card back: still 2 to place, and 2 are left out', () => {
    const at = play(start(), 5, 2), [lost] = leftOut(at, plan), next = takeBack(at, plan, lost!)!;
    expect(leftOut(at, plan)).toEqual([at.dealt[7]]);
    expect(now(next)).toEqual([...now(at), lost]);
    expect([asks(at), asks(next)]).toEqual([[3, 2, 2], [4, 2, 2]]);
    expect(leftOut(next, plan)).toEqual([]);
    const after = play(next, 2);
    expect(leftOut(after, plan)).toHaveLength(2);
    expect([asks(after), now(after)]).toEqual([[3, 2, 2], at.dealt.slice(11, 14)]);
  });
  it('works from the second turn when the first left something out, and the count stays right', () => {
    const at = play(start(), 3), next = takeBack(at, plan, leftOut(at, plan)[1]!)!;
    expect(leftOut(at, plan)).toEqual(at.dealt.slice(3, 5));
    expect(asks(next)).toEqual([4, 2, 2]);
    expect(asks(play(next, 2))).toEqual([3, 2, 2]);
  });
  it('needs a card that was left out', () => {
    expect(leftOut(play(start(), 5), plan)).toEqual([]);
    const at = play(start(), 5, 2);
    for (const card of [at.dealt[0]!, now(at)[0]!, at.dealt[16]!, DECK[40]!]) expect(takeBack(at, plan, card)).toBeNull();
  });
});

describe('Fresh deal', () => {
  const fresh = DECK.slice(40, 43);
  it('burns the whole turn, also what was already placed', () => {
    const at = play(start(), 5), next = freshDeal(put(at, 2), plan, fresh)!;
    expect(next.burned).toEqual(now(at));
    expect(next.at).toEqual({ ...at, dealt: [...at.dealt.slice(0, 5), ...fresh, ...at.dealt.slice(8)] });
    expect(asks(next.at)).toEqual([3, 2, 2]);
  });
  it('takes all five on the first turn, and wants as many new ones', () => {
    expect(now(freshDeal(put(start(), 3), plan, DECK.slice(40, 45))!.at)).toEqual(DECK.slice(40, 45));
    for (const bad of [fresh, [], [...fresh, ...fresh.slice(0, 2)], [...fresh, DECK[43]!, DECK[16]!]]) expect(freshDeal(start(), plan, bad)).toBeNull();
  });
  it('leaves nothing to find of what burned', () => {
    const at = play(freshDeal(play(start(), 5), plan, fresh)!.at, 2);
    expect(leftOut(at, plan)).toEqual([fresh[2]]);
  });
});

describe('Rewind', () => {
  it('plays the last turn again with all its cards, and the same ones come after it', () => {
    const at = play(start(), 5, 2), back = rewind(put(at, 2), plan)!;
    expect(back).toEqual(play(start(), 5));
    expect(now(play(back, 2))).toEqual(now(at));
  });
  it('asks what the turn asked then, also after cards thrown away early', () => {
    const early = play(start(), 3), at = play(early, 2);
    expect([asks(at), asks(rewind(at, plan)!)]).toEqual([[3, 2, 2], asks(early)]);
    expect(asks(rewind(early, plan)!)).toEqual([5, 3, 5]);
  });
  it('gives a card back to the turn it was found in, and keeps one from longer ago', () => {
    const at = play(start(), 4, 2), [first, second] = leftOut(at, plan);
    expect(rewind(takeBack(at, plan, second!)!, plan)).toEqual(rewind(at, plan));
    const found = takeBack(at, plan, first!)!;
    expect(now(play(rewind(found, plan)!, 2))).toEqual(now(found));
  });
  it('does not bring back what burned', () => {
    const at = play(start(), 5, 2), found = takeBack(at, plan, leftOut(at, plan)[0]!)!, { at: burned } = freshDeal(found, plan, DECK.slice(40, 44))!;
    expect(asks(rewind(burned, plan)!)).toEqual([2, 2, 2]);
    expect(now(play(rewind(burned, plan)!, 2))).toEqual(DECK.slice(40, 44));
  });
  it('needs a turn before this one', () => expect(rewind(put(start(), 3), plan)).toBeNull());
});

describe('with an extra turn', () => {
  const six = (first: 3 | 4) => play(start(), first, 2, 2, 2, 2);
  it.each([[3, [3, 2, 2]], [4, [3, 1, 1]]] as const)('%i of the first five down: the sixth asks %j, and none of them changes how many go down', (first, asked) => {
    const at = six(first), [lost] = leftOut(at, plan), count = asked[1];
    expect([at.turn, asks(at)]).toEqual([5, asked]);
    expect(asks(slip(at, plan, at.spots[0]!, 12)!)).toEqual(asked);
    const found = takeBack(at, plan, lost!)!;
    expect(asks(found)).toEqual([4, count, count]);
    const fresh = freshDeal(put(at, 1), plan, DECK.slice(40, 43))!.at;
    expect([asks(fresh), now(fresh)]).toEqual([asked, DECK.slice(40, 43)]);
    // Back a turn, and then the same three again.
    const back = rewind(at, plan)!;
    expect([back.turn, asks(back)]).toEqual([4, [3, 2, 2]]);
    expect(now(play(back, 2))).toEqual(now(at));
    for (const last of [at, found, fresh, play(back, 2)]) expect(placedCount(play(last, count).spots)).toBe(SPOT_COUNT);
  });
  it('Rewind to the first turn opens the question again: all five down, and there is no extra turn', () => {
    const back = rewind(play(start(), 3), plan)!, all = play(back, 5, 2, 2, 2, 2);
    expect([turnsIn(plan, 0, 0), all.turn, placedCount(all.spots)]).toEqual([null, 5, SPOT_COUNT]);
  });
});

it('none of them works in Fantasyland', () => {
  const fantasy = turnsOf('pineapple', true), at = { ...start(DECK.slice(0, 14)), spots: emptySpots().with(0, DECK[0]!) as Spots };
  expect([slip(at, fantasy, DECK[0]!, 1), takeBack(at, fantasy, DECK[1]!), freshDeal(at, fantasy, DECK.slice(20, 34)), rewind(at, fantasy)]).toEqual([null, null, null, null]);
});

it('ends with 13 cards down, no turn asks for three, whatever is played and in whatever order', () => {
  const used = { slip: 0, found: 0, fresh: 0, rewind: 0 };
  for (let seed = 1; seed <= 3_000; seed++) {
    const random = chance(seed), pick = <T>(all: readonly T[]) => all[random(all.length)]!;
    let at = start(shuffle(DECK, random).slice(0, 20)), out: Card[] = [], left = 6;
    while (at.turn === 0 || placedCount(at.spots.map((c) => (c && at.turn < plan.length && now(at).includes(c) ? null : c))) < SPOT_COUNT) {
      if (left && random(2)) {
        left--;
        const kind = random(4), free = at.spots.flatMap((c, i) => (c ? [] : [i])), set = at.spots.filter((c) => c && !now(at).includes(c)), lost = leftOut(at, plan);
        if (kind === 0 && set.length && free.length) { at = slip(at, plan, pick(set)!, pick(free))!; used.slip++; }
        if (kind === 1 && lost.length) { at = takeBack(at, plan, pick(lost))!; used.found++; }
        if (kind === 2) { const next = freshDeal(at, plan, DECK.filter((c) => !at.dealt.includes(c) && !out.includes(c)).slice(0, now(at).length)); if (next) { at = next.at; out = [...out, ...next.burned]; used.fresh++; } }
        if (kind === 3 && at.turn) { at = rewind(at, plan)!; used.rewind++; }
      }
      const { now: came, place, least } = turnOf(at, plan);
      expect([new Set(at.dealt).size, dealtIn(planAfter(plan, at.moves)), at.dealt.some((c) => out.includes(c))]).toEqual([20, 20, false]);
      expect(at.turn ? least === place && place <= 2 && place <= came.length && place > 0 : least === 3 && place === Math.min(5, came.length)).toBe(true);
      if (random(3)) at = play({ ...at, spots: at.spots.map((c) => (c && came.includes(c) ? null : c)) }, least + random(place - least + 1));
      else at = { ...at, spots: put({ ...at, spots: at.spots.map((c) => (c && came.includes(c) ? null : c)) }, 1).spots };
    }
    expect([placedCount(at.spots), at.turn === 5 ? 4 : at.turn === 6 ? 7 : null]).toEqual([SPOT_COUNT, leftOut(at, plan).length]);
  }
  expect(Math.min(...Object.values(used))).toBeGreaterThan(500);
});
