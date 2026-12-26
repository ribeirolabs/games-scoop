import { describe, expect, it, vi } from 'vitest';
import { DECK, shuffle, valueOf, type Card } from 'poker-hands';
import type { SeatView } from '@scoop/protocol';
import { dealtIn, emptySpots, isLegalTurn, OPEN_TURNS, placedCount, SPOT_COUNT, toPlace, turnNow, turnsIn, type Spots, type TurnNow } from '@scoop/rules';
import type { Stage } from '../src/kit/index.ts';
import { arrange, cardAt, clearBoards, emptyCount, fillRest, inOrder, isComplete, landing, moveTo, nextFree, place, sortHand, spotOf, strongestFirst, tap, together, toHand, whereIs, type Arrangement, type Place } from '../src/table/arrangement.ts';
import { CORNER, cornerSize, handXY, layoutTable, nameBox, pointsSize, spotXY, type Rect } from '../src/table/layout.ts';
import { cellXY, gridOf } from '../src/table/openBoards.ts';
import { PRESS } from '../src/table/press.ts';
import { TableScene, type TableProps } from '../src/table/TableScene.ts';

// The table is painted once on a canvas of its own. Nothing here looks at it.
vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) });

/** Repeatable random numbers. */
function dice(seed: number) {
  const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  return (below: number) => Math.floor(next() * below);
}
const boardsOf = (n: number) => Array.from({ length: n }, emptySpots) as [Spots] | [Spots, Spots];
function expectAllThere(a: Arrangement, dealt: readonly Card[]) {
  const all = [...a.hand, ...a.boards.flat().filter((c) => c !== null)];
  if (all.length !== dealt.length || new Set(all).size !== dealt.length || !all.every((c) => dealt.includes(c)) || a.boards.some((b) => b.length !== SPOT_COUNT)) {
    throw new Error(`Cards went missing or doubled: ${JSON.stringify(a)}`);
  }
}

describe('arrangement', () => {
  it.each([[1, 13], [1, 15], [1, 17], [2, 13], [2, 15], [2, 17]])('keeps every card exactly once through thousands of random moves, %i board(s), %i cards each', (n, each) => {
    for (let game = 0; game < 40; game++) {
      const roll = dice(game * 7 + n), dealt = shuffle(DECK, roll).slice(0, n * each);
      let a = arrange(dealt, boardsOf(n));
      for (let i = 0; i < 300; i++) {
        const card = dealt[roll(dealt.length)]!, to = { board: roll(n), spot: roll(13) }, before = a;
        const was = spotOf(a, card), there = cardAt(a, to), kind = roll(20);
        if (kind < 10) {
          a = place(a, card, to);
          expect(cardAt(a, to)).toBe(card);
          if (there && there !== card) expect(was ? cardAt(a, was) : a.hand[before.hand.indexOf(card)]).toBe(there);
        } else if (kind < 14) {
          const index = roll(20);
          a = toHand(a, [card], index);
          expect(a.hand[Math.min(index, a.hand.length - 1)]).toBe(card);
        } else if (kind < 18) {
          const free = nextFree(a, to.board, [0, 1]);
          if (free) expect(cardAt(a, free)).toBeNull();
          else expect(isComplete(a)).toBe(true);
          if (free) a = place(a, card, free);
        } else if (kind === 18) a = sortHand(a, roll(2) ? 'rank' : 'suit');
        else if (roll(8) === 0) a = clearBoards(a);
        expectAllThere(a, dealt);
        expect(isComplete(a)).toBe(a.boards.flat().every((c) => c !== null));
      }
    }
  });

  it('is complete only with 13 different spots filled', () => {
    const dealt = DECK.slice(0, 13);
    let a = arrange(dealt, [emptySpots()]);
    for (let spot = 0; spot < 13; spot++) {
      expect(isComplete(a)).toBe(false);
      a = place(a, dealt[spot]!, { board: 0, spot });
    }
    expect(isComplete(a)).toBe(true);
    // An empty hand is not proof, and neither is the same card twice.
    expect(isComplete({ hand: [], boards: [[...dealt.slice(0, 12), null]] })).toBe(false);
    expect(isComplete({ hand: [], boards: [[...dealt.slice(0, 12), dealt[0]!]] })).toBe(false);
  });

  it('is complete with 13 of 17 placed, stays so when a leftover is swapped in, and is not when only the hand is short', () => {
    const dealt = DECK.slice(0, 17), full = fillRest(arrange(dealt, [emptySpots()]), 0);
    expect(isComplete(full)).toBe(true);
    expect([full.hand, emptyCount(full)]).toEqual([['2s', '3s', '2h', '3h'], 0]);
    const out = full.boards[0]![4]!, swapped = place(full, full.hand[2]!, { board: 0, spot: 4 });
    expect(isComplete(swapped)).toBe(true);
    expect(swapped.hand).toEqual([full.hand[0], full.hand[1], out, full.hand[3]]);
    const short = toHand(full, [out]);
    expect([isComplete(short), emptyCount(short), short.hand.length]).toEqual([false, 1, 5]);
  });

  it('ignores moves that make no sense', () => {
    const a = arrange(DECK.slice(0, 13), [emptySpots()]);
    expect(place(a, 'Ac', { board: 0, spot: 0 })).toBe(a);
    expect(place(a, a.hand[0]!, { board: 1, spot: 0 })).toBe(a);
    expect(place(a, a.hand[0]!, { board: 0, spot: 13 })).toBe(a);
    expect(toHand(a, ['Ac'])).toBe(a);
  });

  it('throws out cards that were not dealt or are there twice', () => {
    const dealt = DECK.slice(0, 13), board = emptySpots();
    board[0] = board[1] = dealt[0]!;
    board[2] = 'Ac';
    const a = arrange(dealt, [board]);
    expectAllThere(a, dealt);
    expect(a.boards[0]!.slice(0, 3)).toEqual([dealt[0], null, null]);
  });

  it('fills bottom, middle, top, and sorts without touching the boards', () => {
    let a = arrange(shuffle(DECK, dice(3)).slice(0, 13), [emptySpots()]);
    const order: number[] = [];
    for (let spot = nextFree(a, 0); spot; spot = nextFree(a, 0)) { order.push(spot.spot); a = place(a, a.hand[0]!, spot); }
    expect(order).toEqual([8, 9, 10, 11, 12, 3, 4, 5, 6, 7, 0, 1, 2]);
    const b = sortHand(clearBoards(a), 'rank');
    expect(b.hand.map(valueOf)).toEqual(b.hand.map(valueOf).sort((x, y) => y - x));
  });
});

const ROWS = [[0, 1, 2], [3, 4, 5, 6, 7], [8, 9, 10, 11, 12]];
describe('several cards at once', () => {
  it('to a row: every row, every set of free spots, every number of cards, every spot tapped, from the hand and from another row', () => {
    for (const row of ROWS) for (let free = 0; free < 2 ** row.length; free++) for (const from of ['hand', ...ROWS.filter((r) => r !== row)] as const) {
      // The row as asked, the hand with eight cards or more, the row they come from full.
      let start = arrange(DECK.slice(0, 26), [emptySpots()]);
      const setUp = [...row.filter((_, i) => !(free & (1 << i))), ...(from === 'hand' ? [] : from)];
      for (const spot of setUp) start = place(start, start.hand[0]!, { board: 0, spot });
      const pool = from === 'hand' ? start.hand : from.map((s) => start.boards[0]![s]!);
      for (let n = 1; n <= Math.min(7, pool.length); n++) for (const spot of row) {
        const picked = pool.slice(-n), to = { board: 0, spot }, before = row.map((s) => start.boards[0]![s]!), empty = before.filter((c) => !c).length;
        const a = moveTo(start, [...picked].reverse(), to), after = row.map((s) => a.boards[0]![s]!), fits = Math.min(n, row.length);
        expectAllThere(a, DECK.slice(0, 26));
        // In the order they stood, and what does not fit stays where it was.
        expect(after.filter((c) => picked.includes(c))).toEqual(picked.slice(0, fits));
        for (const c of picked.slice(fits)) expect(whereIs(a, c)).toEqual(whereIs(start, c));
        const out = before.filter((c) => c && !after.includes(c));
        if (n === 1) {
          expect(cardAt(a, to)).toBe(picked[0]);
          expect(out).toEqual(cardAt(start, to) ? [cardAt(start, to)] : []);
        } else {
          expect(out).toHaveLength(Math.max(0, fits - empty)); // empty spots first
          if (out.length) expect(out).toContain(cardAt(start, to) ?? out[0]);
        }
        for (const c of out) expect(together(whereIs(a, c), whereIs(start, picked[0]!))).toBe(true);
        for (const s of ROWS.flat()) if (!row.includes(s) && !(from !== 'hand' && from.includes(s))) expect(a.boards[0]![s]).toBe(start.boards[0]![s]);
      }
    }
  });

  it('goes round cards that are there for good', () => {
    const dealt = DECK.slice(0, 6), board = emptySpots().with(8, dealt[0]!).with(10, dealt[1]!), a = arrange(dealt, [board], [], dealt.slice(0, 2)), [, , x, y, z] = dealt;
    // A tap on a fixed card is a tap on its row.
    expect(tap(a, [x!], { board: 0, spot: 8 }, dealt[0]!).cards.boards[0]!.slice(8)).toEqual([dealt[0], x, dealt[1], null, null]);
    expect(moveTo(a, [x!, y!, z!], { board: 0, spot: 10 }).boards[0]!.slice(8)).toEqual([dealt[0], x, dealt[1], y, z]);
    expect(tap(a, [], { board: 0, spot: 8 }, dealt[0]!)).toEqual({ cards: a, selected: [] });
    expect(place(a, x!, { board: 0, spot: 8 })).toBe(a);
    expect(place(a, dealt[0]!, { board: 0, spot: 0 })).toBe(a);
    expect(toHand(a, [dealt[0]!])).toBe(a);
    expect(clearBoards(moveTo(a, [x!, y!], { board: 0, spot: 9 })).boards[0]).toEqual(board);
  });

  it('leaves cards alone that are in the row already', () => {
    let a = arrange(DECK.slice(0, 13), [emptySpots()]);
    for (const spot of [8, 9]) a = place(a, a.hand[0]!, { board: 0, spot });
    const [x, y] = [a.boards[0]![8]!, a.boards[0]![9]!];
    expect(landing(a, [x, y], { board: 0, spot: 11 })).toEqual([]);
    expect(landing(a, [x, a.hand[0]!], { board: 0, spot: 9 })).toEqual([{ card: a.hand[0], to: { board: 0, spot: 10 } }]);
  });

  it('back to the hand, side by side, in order', () => {
    const dealt = DECK.slice(0, 13), full = fillRest(arrange(dealt, [emptySpots()]), 0), a = toHand(full, full.boards[0]!.slice(3, 6) as Card[]);
    expect(a.hand).toEqual(full.boards[0]!.slice(3, 6));
    expect(toHand(arrange(dealt, [emptySpots()]), [dealt[7]!, dealt[2]!], 1).hand.slice(0, 4)).toEqual([dealt[0], dealt[2], dealt[7], dealt[1]]);
  });

  it('a tap adds in the same place and moves to any other', () => {
    const dealt = DECK.slice(0, 15), start = arrange(dealt, [emptySpots()]), at = (spot: number) => ({ board: 0, spot });
    let now = { cards: start, selected: [] as readonly Card[] };
    const go = (where: Place | null, card: Card | null) => { now = tap(now.cards, now.selected, where, card); };
    for (const i of [4, 2, 9]) go('hand', dealt[i]!);
    go('hand', dealt[2]!);
    expect(now).toEqual({ cards: start, selected: [dealt[4], dealt[9]] });
    go(at(5), null);
    expect(now.selected).toEqual([]);
    expect(now.cards.boards[0]!.slice(3, 6)).toEqual([dealt[4], dealt[9], null]);
    go(at(3), dealt[4]!); go(at(4), dealt[9]!); // the same row: both
    expect(now.selected).toEqual([dealt[4], dealt[9]]);
    go(at(0), null); // another row
    expect(now.cards.boards[0]!.slice(0, 5)).toEqual([dealt[4], dealt[9], null, null, null]);
    go(at(0), dealt[4]!); go(at(2), null); // one card moves along its own row
    expect(now.cards.boards[0]!.slice(0, 3)).toEqual([null, dealt[9], dealt[4]]);
    go(at(2), dealt[4]!); go('hand', dealt[0]!); // any card in the hand means the hand
    expect(whereIs(now.cards, dealt[4]!)).toBe('hand');
    expect(now.selected).toEqual([]);
    go('hand', dealt[0]!); go(null, null);
    expect(now.selected).toEqual([]);
    for (let i = 0; i < 7; i++) go('hand', now.cards.hand[i]!);
    const rest = now.selected.slice(5);
    go(at(10), null);
    expect(now.selected).toEqual(rest); // what does not fit stays selected
  });

  it.each([[1, 13], [1, 15], [1, 17], [2, 13], [2, 15], [2, 17]])('random taps, drags, sorts, fills and resets lose nothing: %i board(s), %i cards each', (n, each) => {
    for (let game = 0; game < 40; game++) {
      const roll = dice(game * 11 + n), dealt = shuffle(DECK, roll).slice(0, n * each);
      let a = arrange(dealt, boardsOf(n)), selected: readonly Card[] = [];
      for (let i = 0; i < 300; i++) {
        const spot = { board: roll(n), spot: roll(13) }, kind = roll(40);
        if (kind < 20) ({ cards: a, selected } = tap(a, selected, 'hand', a.hand[roll(a.hand.length + 2)] ?? null));
        else if (kind < 32) ({ cards: a, selected } = tap(a, selected, spot, cardAt(a, spot)));
        else if (kind < 33) ({ cards: a, selected } = tap(a, selected, null, null));
        else if (kind < 35) { a = moveTo(a, selected, spot); selected = []; }
        else if (kind < 36) { a = toHand(a, selected, roll(20)); selected = []; }
        else if (kind < 38) a = sortHand(a, roll(2) ? 'rank' : 'suit');
        else if (roll(5) === 0) { a = roll(2) ? fillRest(a, spot.board) : clearBoards(a); selected = []; }
        expectAllThere(a, dealt);
        expect(new Set(selected).size).toBe(selected.length);
        for (const c of selected) expect(together(whereIs(a, c), whereIs(a, selected[0]!))).toBe(true);
        expect(inOrder(a, selected)).toHaveLength(selected.length);
      }
    }
  });
});

describe('fill the rest', () => {
  it('goes by rank, then by suit as Sort does, and never keeps a pair, a straight or a flush together on purpose', () => {
    const hand = '2h Kd 9c As 2s 9s Qh Jh Ac 3d Th 4c 9h 5d 2d'.split(' ') as Card[], full = fillRest(arrange(hand, [emptySpots()]), 0);
    expect(full.boards[0]!.slice(8)).toEqual(['As', 'Ac', 'Kd', 'Qh', 'Jh']);
    expect(full.boards[0]!.slice(3, 8)).toEqual(['Th', '9s', '9h', '9c', '5d']);
    expect(full.boards[0]!.slice(0, 3)).toEqual(['4c', '3d', '2s']);
    expect(full.hand).toEqual(['2h', '2d']);
  });
  it('starts on the board in use, around what is there', () => {
    const dealt = DECK.slice(0, 26), low = strongestFirst(dealt).at(-1)!, a = place(arrange(dealt, boardsOf(2)), low, { board: 1, spot: 8 }), full = fillRest(a, 1), order = strongestFirst(a.hand);
    expect(full.boards[1]!.slice(8)).toEqual([low, ...order.slice(0, 4)]);
    expect(full.boards[0]!.slice(8)).toEqual(order.slice(12, 17));
  });
  it.each([[1, 13], [1, 15], [1, 17], [2, 13], [2, 15], [2, 17]])('puts the hand, strongest first, in the free spots in order, and moves nothing else: %i board(s), %i cards each', (n, each) => {
    for (let game = 0; game < 100; game++) {
      const roll = dice(game + n * 1000), dealt = shuffle(DECK, roll).slice(0, n * each);
      let a = arrange(dealt, boardsOf(n));
      for (let i = roll(n * 13 + 1); i > 0; i--) a = place(a, dealt[roll(dealt.length)]!, { board: roll(n), spot: roll(13) });
      if (roll(2)) a = sortHand(a, roll(2) ? 'rank' : 'suit');
      const board = roll(n), full = fillRest(a, board);
      let taps = a, on = board;
      for (const card of strongestFirst(a.hand)) { const to = nextFree(taps, on, [0, 1]); if (!to) break; taps = place(taps, card, to); on = to.board; }
      expect(full).toEqual(taps);
      expect(isComplete(full)).toBe(true);
      // Left out: the weakest, in the order they stood in.
      const out = strongestFirst(a.hand).slice(a.hand.length - n * (each - 13));
      expect(full.hand).toEqual(a.hand.filter((c) => out.includes(c)));
      // However the hand is sorted, the same cards go to the same spots.
      for (const by of ['rank', 'suit'] as const) expect(fillRest(sortHand(a, by), board).boards).toEqual(full.boards);
      a.boards.forEach((b, i) => b.forEach((card, spot) => { if (card) expect(full.boards[i]![spot]).toBe(card); }));
    }
  });
});

const SIZES = [[320, 480], [375, 548], [390, 664], [390, 844], [430, 932], [820, 1180], [768, 1024], [600, 700], [1024, 768], [1180, 820], [1280, 800], [1366, 650], [844, 390], [667, 375], [1920, 1080], [2560, 1440]] as const;
/** The stage's own arithmetic. */
function units(w: number, h: number) {
  const scale = Math.min(w / 390, h / 560, 1.7);
  return { W: w / scale, H: h / scale, scale };
}

/** What the clock covers: its frame, or its letters. */
const clockOf = ({ clock: c }: ReturnType<typeof layoutTable>): Rect[] => (!c ? [] : c.box ? [c.box] : [{ x: c.x - c.size * 0.75, y: c.y - c.size * 0.36, w: c.size * 1.5, h: c.size * 0.72 }]);

/** Menu, and Reset right under it: a small gap between what can be touched, a larger one between what is drawn, and clear of the marks on the table's edge. */
function keysAreRight(at: ReturnType<typeof layoutTable>, scale: number) {
  const { guide, back, menuKey, backKey } = at, inIt = (k: Rect, r: Rect) => k.x >= r.x - 0.01 && k.y >= r.y - 0.01 && k.x + k.w <= r.x + r.w + 0.01 && k.y + k.h <= r.y + r.h + 0.01;
  expect([back!.x, back!.w, back!.h, backKey!.x, backKey!.w]).toEqual([guide.x, guide.w, guide.h, menuKey.x, menuKey.w]);
  expect((back!.y - guide.y - guide.h) * scale).toBeCloseTo(4);
  expect((backKey!.y - menuKey.y - menuKey.h) * scale).toBeGreaterThan(8);
  expect([inIt(menuKey, guide), inIt(backKey!, back!)]).toEqual([true, true]);
  if (at.kind === 'tall') expect(menuKey.y - at.tables[0]!.y).toBeGreaterThanOrEqual(22.5);
  // On its side the table, its marks and the friends all end before them.
  else for (const r of [...at.tables, ...at.panels]) expect((backKey!.x - r.x - r.w) * scale).toBeGreaterThan(4);
}

describe('layout, open face with friends', () => {
  const cases = SIZES.flatMap(([w, h]) => [1, 2, 3].flatMap((others) => [5, 14].map((cards) => [w, h, others, cards] as const)));
  it.each(cases)('%i by %i, %i others, %i cards: every board in sight, nothing on top of anything, and ranks big enough to read', (w, h, others, cards) => {
    const u = units(w, h), at = layoutTable({ ...u, boards: 1, cards, others, waiting: false, clock: true, turns: cards === 5, showing: true });
    const around = (x: number, y: number, k: number): Rect => ({ x: x - 29 * k, y: y - 43 * k, w: 58 * k, h: 86 * k });
    const hits = (a: Rect, b: Rect) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
    const mine = Array.from({ length: 13 }, (_, s) => around(...spotXY(at, 0, s), at.boardScale)), hand = Array.from({ length: cards }, (_, i) => { const [x, y] = handXY(at, i, cards); return around(x, y, at.handScale); });
    const fixed = [at.guide, at.you, ...at.panels, at.status, at.main, ...Object.values(at.sorts), ...(at.reset ? [at.reset] : []), ...(at.back ? [at.back] : []), ...clockOf(at)];
    expect(at.panels).toHaveLength(others);
    expect(!!at.back).toBe(!at.reset);
    if (at.back) keysAreRight(at, u.scale);
    for (const r of [...mine, ...hand, ...fixed]) {
      expect(Math.min(r.x, r.y)).toBeGreaterThanOrEqual(-0.5);
      expect(r.x + r.w).toBeLessThanOrEqual(u.W + 0.5);
      expect(r.y + r.h).toBeLessThanOrEqual(u.H + 0.5);
    }
    for (const r of fixed) for (const q of [...mine, ...hand]) expect(hits(r, q)).toBe(false);
    for (const r of mine) for (const q of hand) expect(hits(r, q)).toBe(false);
    fixed.forEach((r, i) => fixed.slice(i + 1).forEach((q) => expect(hits(r, q)).toBe(false)));
    for (const r of at.panels) {
      const grid = gridOf(r), cells = Array.from({ length: 13 }, (_, s): Rect => { const [x, y] = cellXY(grid, s); return { x, y, w: grid.w, h: grid.h }; });
      for (const c of cells) expect(c.x >= r.x && c.y >= r.y + grid.head - 1 && c.x + c.w <= r.x + r.w && c.y + c.h <= r.y + r.h).toBe(true);
      cells.forEach((c, i) => cells.slice(i + 1).forEach((q) => expect(hits(c, q)).toBe(false)));
      // In screen pixels. 320 wide is smaller than any phone we mean.
      if (w >= 375) expect(grid.w * u.scale).toBeGreaterThan(17);
      // Low cards have the suit beside the rank, so they are wider instead.
      if (w >= 375 && cards === 5) expect(grid.h * u.scale).toBeGreaterThan(grid.w * u.scale > 26 ? 20 : 25);
    }
  });
});

describe('layout', () => {
  const cases = SIZES.flatMap(([w, h]) => [[1, 0], [1, 1], [1, 2], [1, 3], [2, 0]].flatMap(([b, o]) => [13, 15, 17].flatMap((each) => [false, true].map((waiting) => [w, h, b, each, o, waiting] as const))));
  it.each(cases)('%i by %i, %i board(s), %i cards each, %i others, waiting %s: all on screen, nothing on top of anything', (w, h, boards, each, others, waiting) => {
    const u = units(w, h), at = layoutTable({ ...u, boards: boards as 1 | 2, cards: boards! * each, others: others!, waiting, clock: others! > 0 });
    const around = (x: number, y: number, k: number): Rect => ({ x: x - 29 * k, y: y - 43 * k, w: 58 * k, h: 86 * k });
    const hits = (a: Rect, b: Rect) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
    const spots = Array.from({ length: at.tabs ? 1 : boards! }, (_, b) => Array.from({ length: 13 }, (_, s) => around(...spotXY(at, b, s), at.boardScale))).flat();
    const away = waiting && others! > 0 && at.kind === 'tall', count = boards! * each;
    const hand = away ? [] : Array.from({ length: count }, (_, i) => { const [x, y] = handXY(at, i, count); return around(x, y, at.handScale); });
    const fixed = [at.guide, at.status, at.main, ...(away ? [] : Object.values(at.sorts)), ...(at.reset ? [at.reset] : []), ...(at.back ? [at.back] : []), ...clockOf(at), ...at.panels, ...(at.tabs ?? []), ...(at.shelf ? [at.shelf] : [])];
    for (const r of [...spots, ...hand, ...fixed, at.you]) {
      expect(r.x).toBeGreaterThanOrEqual(-0.5);
      expect(r.y).toBeGreaterThanOrEqual(-0.5);
      expect(r.x + r.w).toBeLessThanOrEqual(u.W + 0.5);
      expect(r.y + r.h).toBeLessThanOrEqual(u.H + 0.5);
    }
    spots.forEach((r, i) => spots.slice(i + 1).forEach((q) => expect(hits(r, q)).toBe(false)));
    for (const r of fixed) for (const q of [...spots, ...hand]) expect(hits(r, q)).toBe(false);
    for (const r of hand) for (const q of spots) expect(hits(r, q)).toBe(false);
    fixed.forEach((r, i) => fixed.slice(i + 1).forEach((q) => expect(hits(r, q)).toBe(false)));
    expect(hits(at.guide, at.you)).toBe(false);
    if (at.kind === 'tall') for (const q of [...spots, ...hand, ...fixed]) expect(hits(at.you, q)).toBe(false);
    if (at.shelf) for (const r of [at.you, at.tables[0]!]) expect(hits(r, at.shelf)).toBe(false);
    if (boards === 1 && !others && at.kind === 'wide' && h >= 390) expect(at.shelf).not.toBeNull();
    // A computer, or a tablet on its side, has Reset in the bar. Everywhere else it is under the menu, unless you wait.
    expect(!!at.reset).toBe(at.kind === 'wide' && h >= 500);
    expect(!!at.back).toBe(!at.reset && !away);
    if (at.back) keysAreRight(at, u.scale);
    if (at.reset) expect(at.labels).toBeNull();
    if (at.kind === 'wide') {
      const row = [at.sorts.suit, at.sorts.rank, at.status, ...(at.clock ? [at.clock.box!] : []), ...(at.reset ? [at.reset] : []), at.main];
      row.forEach((r, i) => i && expect(r.x * u.scale).toBeGreaterThanOrEqual((row[i - 1]!.x + row[i - 1]!.w) * u.scale + 7.9));
      expect(at.waiting.x + at.waiting.w).toBeLessThan(at.main.x);
      expect(at.status.w).toBeGreaterThan(100); // two short lines
    } else {
      // The hand's own cards stand up when they are selected, and still clear the keys.
      if (!away) for (let i = 0; i < count; i++) expect(handXY(at, i, count)[1] - (43 + at.hand.lift) * at.handScale).toBeGreaterThanOrEqual(at.sorts.suit.y + at.sorts.suit.h - 0.5);
      // What stands beside the top row fits there, also with many points and in the last round.
      const size = cornerSize(at, 'Round 10/10'.length);
      if (w >= 360) expect(size * u.scale).toBeGreaterThanOrEqual(13.9);
      expect(size * CORNER.high).toBeLessThanOrEqual(at.you.h + 0.5);
      expect(pointsSize(at, size, '−128'.length) * u.scale).toBeGreaterThanOrEqual(w >= 360 ? 26 : 20);
    }
    // The longest name of a hand lies on the bottom edge of its own row: big enough to read, off the ranks, off the next row and off everything else.
    for (let b = 0; b < (at.tabs ? 1 : boards!); b++) [0, 3, 8].forEach((first, row) => {
      const r = nameBox(at, b, row, u.scale), k = at.boardScale, y = spotXY(at, b, first)[1], t = at.tables[b]!;
      expect(r.size * u.scale).toBeGreaterThanOrEqual(13.9);
      expect(r.y + r.h).toBeLessThan(y + (93 - 43) * k); // where the next row begins
      if (h >= 390 && !waiting) expect(r.y).toBeGreaterThan(y + 22 * k - 0.1); // the suit ends at 29, the rank long before
      expect(r.y).toBeGreaterThan(y); // never the upper half
      expect([r.x >= t.x, r.x + r.w <= t.x + t.w, r.y + r.h <= t.y + t.h]).toEqual([true, true, true]);
      for (const q of [...hand, ...fixed]) expect(hits(r, q)).toBe(false);
    });
    // Buttons stay big enough to touch.
    for (const r of [at.guide, ...(at.back ? [at.back] : []), at.main, ...Object.values(at.sorts), ...(at.tabs ?? [])]) expect(Math.min(r.w, r.h) * u.scale).toBeGreaterThanOrEqual(43.9);
  });

  it.each(SIZES)('%i by %i: Give up is easy to touch, clear of every card, and far from the main button', (w, h) => {
    const u = units(w, h), hits = (a: Rect, b: Rect) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
    for (const [others, barFrom] of [[0, undefined], [0, 12], [0, 178], [1, undefined], [2, undefined], [3, undefined]] as const) for (const waiting of others ? [false, true] : [false]) {
      const at = layoutTable({ ...u, boards: 1, cards: 5, others, waiting, clock: others > 0, turns: true, showing: others > 0, barFrom }), r = at.giveUp!;
      expect(Math.min(r.w, r.h) * u.scale).toBeGreaterThanOrEqual(43.9);
      const card = (x: number, y: number, k: number): Rect => ({ x: x - 29 * k, y: y - 43 * k, w: 58 * k, h: 86 * k });
      const cards = [...Array.from({ length: 13 }, (_, spot) => card(...spotXY(at, 0, spot), at.boardScale)), ...Array.from({ length: 5 }, (_, i) => { const [x, y] = handXY(at, i, 5); return card(x, y, at.handScale); })];
      for (const q of [...cards, ...Object.values(at.sorts), at.main, at.status, at.guide, ...(at.back ? [at.back] : []), ...at.panels, ...clockOf(at), ...(at.thing ? [{ x: at.thing.x - 43, y: at.thing.y - 43, w: 86, h: 86 }] : [])]) expect(hits(r, q)).toBe(false);
      const across = Math.max(at.main.x - r.x - r.w, r.x - at.main.x - at.main.w), down = Math.max(at.main.y - r.y - r.h, r.y - at.main.y - at.main.h);
      expect(Math.max(across, down) * u.scale).toBeGreaterThan(40);
    }
    expect(layoutTable({ ...u, boards: 1, cards: 15, others: 0, waiting: false, clock: false }).giveUp).toBeNull();
  });

  it.each(SIZES)('%i by %i: the button begins where it is told, and nothing else moves upright', (w, h) => {
    const u = units(w, h), of = (barFrom?: number) => layoutTable({ ...u, boards: 1, cards: 15, others: 0, waiting: false, clock: false, barFrom }), plain = of();
    for (const from of [12, 110, 178]) {
      const at = of(from);
      expect(at.main.x + at.main.w).toBeCloseTo(plain.main.x + plain.main.w);
      if (at.kind === 'tall') {
        expect([at.main.x * u.scale, at.status.x * u.scale]).toEqual([expect.closeTo(from), expect.closeTo(from)]);
        expect({ ...at, bar: 0, main: 0, status: 0, waiting: 0 }).toEqual({ ...plain, bar: 0, main: 0, status: 0, waiting: 0 });
      } else expect([at.tray!.x, at.sorts.suit.x, at.hand.x]).toEqual([214, 214, 214 + at.tray!.w / 2]); // room under the board, however many there are
    }
  });
});

const seat = (i: number, change: Partial<SeatView> = {}): SeatView => ({ seat: i, name: `P${i}`, face: 'teo', connected: true, heldUntil: null, away: false, returning: false, ready: true, set: false, placed: 0, total: 0, ...change });
let deals = 0;
function setUp(boards: number, others: number, change: Partial<TableProps> = {}, [w, h] = [390, 844], each = 13) {
  const u = units(w!, h!);
  const stage = { ...u, T: 0, ox: u.W / 2, bits: [], pops: [], canvas: { getBoundingClientRect: () => ({ width: w, height: h }) }, wait: () => new Promise(() => {}), spark() {}, jolt() {} } as unknown as Stage;
  const props: TableProps = {
    dealId: `t${++deals}`, dealt: shuffle(DECK, dice(deals)).slice(0, boards * each), boards: boardsOf(boards), clock: 90, deadline: Date.now() + 60_000, isSet: false,
    me: { name: 'Me', face: 'you', total: 0 }, others: Array.from({ length: others }, (_, i) => seat(i + 1)), onArrange: vi.fn(), onSet: vi.fn(), onEdit: vi.fn(), ...change,
  };
  const scene = new TableScene(props);
  scene.enter(stage);
  return { scene, stage, props, u };
}
const finger = (type: string, id = 1) => ({ type, pointerId: id, button: 0, isPrimary: id === 1 }) as PointerEvent;

describe('the table', () => {
  it.each([[1, 3, 390, 844, 13], [1, 1, 390, 844, 17], [2, 0, 390, 844, 13], [2, 0, 390, 844, 17], [2, 0, 1280, 800, 15], [1, 1, 1280, 800, 15]])('never loses a card to random fingers: %i board(s), %i others, %i by %i, %i cards each', (boards, others, w, h, each) => {
    const roll = dice(w + boards), { scene, props, u } = setUp(boards, others, {}, [w, h], each);
    let sent: Spots[] = [];
    props.onArrange = (b) => { sent = b; };
    for (let i = 0; i < 6000; i++) {
      const at = scene.snapshot().layout!, near = (): [number, number] => {
        const n = scene.snapshot().cards.hand.length;
        if (roll(8) === 0) return [roll(u.W), roll(u.H)];
        const [x, y] = roll(2) && n ? handXY(at, roll(n), n) : spotXY(at, scene.snapshot().board, roll(13));
        return [x + roll(20) - 10, y + roll(20) - 10];
      };
      const kind = roll(100), [x, y] = near();
      if (kind < 30) scene.down(x, y, finger('pointerdown', 1 + roll(2)));
      else if (kind < 60) scene.move(x, y, finger('pointermove', 1 + roll(2)));
      else if (kind < 80) scene.up(x, y, finger('pointerup', 1 + roll(2)));
      else if (kind < 84) scene.up(x, y, finger('pointercancel'));
      else if (kind < 92) scene.press(roll(2) ? { hand: roll(35) } : { board: roll(boards), spot: roll(13) });
      else if (kind < 94) scene.sortBy(roll(2) ? 'rank' : 'suit');
      else if (kind < 95) scene.putDown();
      else if (kind < 96) scene.show(roll(2));
      else if (kind < 97 && roll(4) === 0) scene.clear();
      else if (kind < 97 && roll(6) === 0) scene.fill();
      else if (kind < 98) scene.setHand();
      else if (kind < 99) scene.editHand();
      else scene.layout();
      for (let k = roll(6); k > 0; k--) scene.step(1 / 60);
      const view = scene.snapshot();
      expectAllThere(view.cards, props.dealt);
      if (sent.length) expect(sent).toEqual(view.cards.boards);
      if (view.phase === 'wait') expect(view.complete).toBe(true);
      const where = view.selected.map((c) => whereIs(view.cards, c));
      for (const at of where) expect(together(at, where[0]!)).toBe(true);
      if (view.phase !== 'play') expect(view.selected).toEqual([]);
    }
  });

  /** One by one, to the next free spot. */
  const fill = (scene: TableScene, n = 13) => { for (let i = 0; i < n; i++) { scene.press({ hand: 0 }); scene.press(nextFree(scene.snapshot().cards, 0, [1])!); } };

  it.each(['fingers', 'time'])('filling hands over every card at once, holds Set hand back until they land, and survives %s', async (what) => {
    vi.useFakeTimers();
    const { scene, props, stage } = setUp(2, 0, { deadline: Date.now() + 5000 }), waits: (() => void)[] = [];
    stage.wait = () => new Promise((ok) => waits.push(ok));
    fill(scene, 3);
    const kept = [8, 9, 10].map((spot) => scene.snapshot().cards.boards[0]![spot]);
    scene.fill();
    expect(scene.snapshot()).toMatchObject({ filling: true, complete: true });
    expect(isComplete({ hand: [], boards: vi.mocked(props.onArrange).mock.lastCall![0] })).toBe(true);
    expect([8, 9, 10].map((spot) => scene.snapshot().cards.boards[0]![spot])).toEqual(kept);
    scene.setHand();
    expect(props.onSet).not.toHaveBeenCalled();
    if (what === 'time') { vi.advanceTimersByTime(5001); scene.step(1 / 120); expect(scene.snapshot().phase).toBe('over'); }
    else {
      for (let i = 0; i < 40; i++) { waits.splice(0).forEach((ok) => ok()); await Promise.resolve(); await Promise.resolve(); }
      expect(scene.snapshot()).toMatchObject({ filling: false, phase: 'play', board: 1 });
      scene.setHand();
      expect(props.onSet).toHaveBeenCalledTimes(1);
    }
    expectAllThere(scene.snapshot().cards, props.dealt);
    vi.useRealTimers();
  });

  describe('a finger that rests', () => {
    /** One hand of 15 on a phone, cards at rest. */
    function table(placed = 0, each = 15, size: [number, number] = [390, 844]) {
      const { scene, props } = setUp(1, 1, {}, size, each), look = scene.snapshot;
      fill(scene, placed);
      const wait = (ms: number) => { for (let t = 0; t < ms; t += 5) scene.step(0.005); };
      wait(2000);
      vi.mocked(props.onArrange).mockClear();
      const card = (i: number) => handXY(look().layout!, i, look().cards.hand.length).slice(0, 2) as [number, number], spot = (i: number) => spotXY(look().layout!, 0, i);
      const gap = (): [number, number] => { const { tables, boardY } = look().layout!; return [tables[0]!.x + 6, boardY + 40]; };
      const down = (at: [number, number], id = 1) => scene.down(...at, finger('pointerdown', id)), up = (at: [number, number], type = 'pointerup', id = 1) => scene.up(...at, finger(type, id));
      const move = ([x, y]: [number, number], dx: number, dy = 0) => scene.move(x + dx, y + dy, finger('pointermove'));
      return { scene, props, look, wait, card, spot, gap, down, up, move };
    }

    it('on the hand does nothing', () => {
      const { scene, look, wait, card, down, up } = table(4), before = look(), at = card(2);
      down(at);
      wait(PRESS.slow * 2);
      up(at);
      expect(look()).toBe(before);
      scene.fill();
      expect(look().cards).toEqual(fillRest(before.cards, 0));
    });

    it.each([['a card', [390, 844]], ['the felt', [390, 844]], ['a card', [844, 390]], ['a card', [1280, 800]], ['the felt', [1280, 800]]] as const)('on the table never asks and moves nothing, on %s, %j', (where, size) => {
      const { look, wait, spot, gap, down, up } = table(13, 15, [...size]), before = look(), at = where === 'a card' ? spot(4) : gap();
      for (const ms of [PRESS.tap + 20, PRESS.slow + 20, 5000]) {
        down(at); wait(ms);
        expect(look()).toBe(before);
        up(at); wait(500);
        expect(look()).toBe(before);
      }
    });

    it('with a card selected, does not put it where the finger was', () => {
      const { look, wait, card, spot, down, up } = table(13);
      down(card(0)); up(card(0)); wait(500);
      const { cards, selected } = look();
      expect(selected).toHaveLength(1);
      down(spot(4)); wait(PRESS.tap + 20); up(spot(4)); wait(500);
      expect(look()).toMatchObject({ cards, selected, asking: false });
      down(spot(4)); wait(100); up(spot(4)); // a real tap does
      expect(look().cards.boards[0]![4]).toBe(selected[0]);
    });

    it.each([0, 300, 500, PRESS.slow - 10, 2000])('moving after %i ms is a drag', (ms) => {
      const { look, wait, card, spot, down, up, move } = table(), at = card(0), first = look().cards.hand[0], [x, y] = spot(6);
      down(at); wait(ms); move(at, 5);
      expect(look().dragging).toBe(false);
      move(at, 8);
      expect(look().dragging).toBe(true);
      wait(1000);
      move(at, x - at[0], y + 14 - at[1]); up([x, y + 14]);
      expect(look().cards.boards[0]![6]).toBe(first);
      expect(look().cards.hand).toHaveLength(14);
    });

    it('on a placed card can still drag it, and survives a small slip before a tap', () => {
      const { look, wait, card, spot, down, up, move } = table(13), at = spot(4), placed = look().cards.boards[0]![4], [x, y] = card(0);
      down(at); wait(200); move(at, 5); up([at[0] + 5, at[1]]);
      expect(look().selected).toEqual([placed]);
      down(at); up(at); wait(500);
      down(at); wait(1500); move(at, 8);
      expect(look().dragging).toBe(true);
      move(at, x - at[0], y + 14 - at[1]); up([x, y + 14]);
      expect(look().cards.hand).toContain(placed);
    });

    it('let go early is a tap, and let go later is nothing', () => {
      const { look, wait, card, spot, down, up } = table(13), at = spot(4), { cards } = look();
      down(at); wait(PRESS.tap + 20); up(at); wait(1000);
      expect(look()).toMatchObject({ selected: [], asking: false });
      down(at); wait(PRESS.tap - 20); up(at);
      expect(look().selected).toEqual([cards.boards[0]![4]]);
      expect(look().cards).toBe(cards); // a tap never sends a card away
      up(at); down(at); up(at);
      // In the hand a slow tap is one too.
      down(card(0)); wait(PRESS.tap + 100); up(card(0));
      expect(look().selected).toEqual([cards.hand[0]]);
    });

    it('two quick taps are two taps', () => {
      const { look, wait, card, down, up } = table(), at = card(3);
      for (let i = 0; i < 2; i++) { down(at); wait(40); up(at); expect(look().selected).toHaveLength(1 - i); wait(100); }
      expect(look()).toMatchObject({ asking: false, filling: false });
    });
    it('two thumbs that overlap are two taps', () => {
      const { look, wait, card, down, up } = table(), { hand } = look().cards;
      down(card(2)); wait(60); down(card(5), 2); wait(40); up(card(2)); wait(40); up(card(5), 'pointerup', 2);
      expect(look().selected).toEqual([hand[2], hand[5]]);
    });

    it.each(['second finger on the table', 'pointercancel', 'something over the table', 'another card moved by keyboard'])('is cancelled by: %s', (what) => {
      const { scene, look, wait, spot, gap, down, up } = table(8), at = spot(9);
      down(at); wait(300);
      if (what === 'second finger on the table') down(gap(), 2);
      else if (what === 'pointercancel') up(at, 'pointercancel');
      else if (what === 'something over the table') scene.forgetPress();
      else fill(scene, 1);
      const { cards } = look();
      wait(1000); up(at);
      expect(look()).toMatchObject({ cards, asking: false, selected: [] });
    });

    it('is cancelled by the end of the clock and by a hand that is set', () => {
      for (const what of ['clock', 'set']) {
        const { scene, props, look, wait, spot, down, up } = table(13), at = spot(4), before = look().cards;
        down(at); wait(300);
        scene.sync(what === 'set' ? { ...props, isSet: true } : { ...props, deadline: Date.now() - 1 });
        wait(1000); up(at);
        expect(look()).toMatchObject({ phase: what === 'set' ? 'wait' : 'over', asking: false, cards: before });
      }
    });

    it('does nothing on cards left over, nor on an empty table', () => {
      const full = table(13), left = full.card(0), { cards } = full.look();
      full.down(left); full.wait(PRESS.slow + 50); full.up(left);
      expect(full.look()).toMatchObject({ cards, selected: [], asking: false });
      const empty = table(0), felt = empty.gap();
      empty.down(felt); empty.wait(PRESS.slow + 50); empty.up(felt);
      expect(empty.look()).toMatchObject({ asking: false });
      expect(empty.look().cards.hand).toHaveLength(15);
    });
  });

  describe('reset', () => {
    it('asks, and the answer decides: a tap beside the question is a no, and nothing else', () => {
      const { scene } = setUp(1, 1), look = scene.snapshot;
      fill(scene);
      const before = look().cards, at = spotXY(look().layout!, 0, 4);
      scene.askReset();
      expect(look()).toMatchObject({ asking: true, cards: before });
      scene.down(...at, finger('pointerdown')); scene.up(...at, finger('pointerup'));
      expect(look()).toMatchObject({ asking: false, cards: before, selected: [] });
      scene.askReset(); scene.answer(true);
      expect(look()).toMatchObject({ asking: false });
      expect(look().cards.hand).toHaveLength(13);
    });

    it('keeps what was selected, unless the answer is yes', () => {
      const { scene } = setUp(1, 1, {}, [390, 844], 15), look = scene.snapshot;
      fill(scene);
      scene.press({ hand: 0 });
      const { selected } = look();
      expect(selected).toHaveLength(1);
      scene.askReset();
      expect(look()).toMatchObject({ asking: true, selected });
      scene.answer(false);
      expect(look().selected).toEqual(selected);
      scene.askReset(); scene.answer(true);
      expect(look().selected).toEqual([]);
    });

    it('works only with something to take back, whatever the cards are, and not once the hand is set', () => {
      const { scene, props } = setUp(1, 1), can = () => { scene.askReset(); const { asking } = scene.snapshot(); scene.answer(false); return [scene.canReset(), asking]; };
      expect(can()).toEqual([false, false]);
      fill(scene, 1);
      expect(can()).toEqual([true, true]);
      fill(scene, 12);
      expect(can()).toEqual([true, true]);
      scene.sync({ ...props, isSet: true });
      expect(can()).toEqual([false, false]);
    });

    it('takes back both hands', () => {
      const { scene } = setUp(2, 0), look = scene.snapshot;
      fill(scene, 26);
      expect(look().cards.hand).toHaveLength(0);
      scene.askReset(); scene.answer(true);
      expect(look().cards.hand).toHaveLength(26);
    });
  });

  it.each(['tap', 'drag'])('with every spot filled, a leftover swaps with a placed card by %s, and Set hand stays on', (how) => {
    vi.useFakeTimers();
    const { scene, props } = setUp(1, 1, { deadline: Date.now() + 60_000 }, [390, 844], 15), look = scene.snapshot;
    const settle = () => { for (let i = 0; i < 240; i++) scene.step(1 / 120); }, wait = (ms: number) => { vi.advanceTimersByTime(ms); };
    const tap = (x: number, y: number) => { scene.down(x, y, finger('pointerdown')); scene.up(x, y, finger('pointerup')); wait(500); settle(); };
    const leftover = (i: number) => handXY(look().layout!, i, 2).slice(0, 2) as [number, number], spot = (i: number) => spotXY(look().layout!, 0, i);
    fill(scene);
    settle();
    expect(look()).toMatchObject({ complete: true });
    const [a, b] = look().cards.hand, x = look().cards.boards[0]![6]!;
    if (how === 'drag') {
      const [px, py] = leftover(0), [sx, sy] = spot(6);
      scene.down(px, py, finger('pointerdown')); scene.move(sx, sy + 14, finger('pointermove')); scene.up(sx, sy + 14, finger('pointerup'));
    } else {
      tap(...leftover(1));
      expect(look().selected).toEqual([b]);
      tap(...leftover(1)); // again: down
      expect(look().selected).toEqual([]);
      tap(...leftover(0));
      expect(look().selected).toEqual([a]);
      tap(...spot(6));
    }
    expect(look().cards.boards[0]![6]).toBe(a);
    expect(look().cards.hand).toEqual([x, b]);
    expect(look()).toMatchObject({ complete: true, selected: [] });
    // The other way round: take one back, then put another in its place.
    wait(500); settle();
    tap(...spot(6));
    tap(...leftover(0));
    expect(look()).toMatchObject({ complete: false, selected: [] });
    const free = handXY(look().layout!, 1, 3);
    tap(free[0], free[1]);
    tap(...spot(6));
    expect(look()).toMatchObject({ complete: true });
    expect(look().cards.boards[0]![6]).toBe(b);
    const now = look().cards;
    scene.setHand();
    expect(vi.mocked(props.onSet).mock.lastCall![0]).toEqual(now.boards);
    vi.useRealTimers();
  });

  describe('selecting', () => {
    function table(boards = 1, each = 13) {
      const made = setUp(boards, 0, { deadline: null, hand: { cards: [], sort: null } }, [390, 844], each), { scene } = made, look = scene.snapshot;
      const wait = (ms: number) => { for (let t = 0; t < ms; t += 5) scene.step(0.005); };
      wait(1500);
      const card = (i: number) => handXY(look().layout!, i, look().cards.hand.length).slice(0, 2) as [number, number], spot = (i: number) => spotXY(look().layout!, 0, i);
      const tap = (at: [number, number]) => { scene.down(...at, finger('pointerdown')); wait(30); scene.up(...at, finger('pointerup')); };
      const drag = (from: [number, number], [x, y]: [number, number]) => { scene.down(...from, finger('pointerdown')); scene.move(x, y + 14, finger('pointermove')); scene.up(x, y + 14, finger('pointerup')); };
      return { ...made, look, wait, card, spot, tap, drag };
    }
    it('five cards and one tap on the bottom row, told to the server once', () => {
      const { props, look, card, spot, tap } = table(), { hand } = look().cards;
      for (const i of [10, 0, 7, 3, 5]) tap(card(i));
      expect(props.onArrange).not.toHaveBeenCalled();
      tap(spot(11));
      expect(look().cards.boards[0]!.slice(8)).toEqual([0, 3, 5, 7, 10].map((i) => hand[i]));
      expect(look().selected).toEqual([]);
      expect(props.onArrange).toHaveBeenCalledTimes(1);
    });
    it('a card on its way up is not in the way of the next tap', () => {
      const { look, card, spot, tap } = table();
      for (const i of [3, 4, 5, 6, 7]) tap(card(i));
      tap(spot(8)); // they leave one by one
      const before = look().cards;
      for (const i of [2, 3, 4]) { tap(card(i)); expect(look().cards).toBe(before); }
      for (const c of look().selected) expect(look().cards.hand).toContain(c);
      expect(look().selected.length).toBeGreaterThan(0);
    });
    it('dragging one of them brings them all, and dragging another one does not', () => {
      const { look, wait, card, spot, drag, tap } = table(), { hand } = look().cards;
      for (const i of [1, 4, 9]) tap(card(i));
      wait(800);
      drag(card(6), spot(0));
      expect(look().cards.boards[0]![0]).toBe(hand[6]);
      expect(look().selected).toEqual([1, 4, 9].map((i) => hand[i]));
      wait(1500);
      drag(card(4), spot(12));
      expect(look().cards.boards[0]!.slice(8)).toEqual([hand[1], hand[4], hand[9], null, null]);
      expect(look().selected).toEqual([]);
    });
    it('let go beside the rows, cards from the hand stay selected and cards from the table go back', () => {
      const { look, wait, card, spot, drag, tap } = table(), { cards } = look();
      for (const i of [1, 4]) tap(card(i));
      const { selected } = look(), beside: [number, number] = [10, spot(0)[1]];
      wait(800);
      drag(card(4), beside);
      expect(look()).toMatchObject({ cards, selected, dragging: false });
      tap(spot(8)); wait(1500);
      tap(spot(8)); tap(spot(9)); wait(800);
      drag(spot(9), beside);
      expect(look().cards.hand).toHaveLength(13);
      expect(look().selected).toEqual([]);
    });
    it('sorting and turning to the other hand keep it, filling and setting do not', () => {
      const { scene, look, card, spot, tap } = table(2);
      for (const i of [0, 5, 6]) tap(card(i));
      const { selected } = look();
      scene.sortBy('suit');
      scene.show(1);
      expect(look().selected).toEqual(selected);
      tap(spot(1));
      expect(new Set(look().cards.boards[1]!.slice(0, 3))).toEqual(new Set(selected));
      scene.press({ hand: 0 });
      scene.fill();
      expect(look().selected).toEqual([]);
    });
    it('ends with the clock', () => {
      const { scene, props, look, card, tap } = table();
      tap(card(2));
      scene.sync({ ...props, deadline: Date.now() - 1 });
      scene.step(1 / 120);
      expect(look()).toMatchObject({ phase: 'over', selected: [] });
    });
    it('says how many are selected, and never what they would make', () => {
      const { scene, look } = table(), said = () => look().said.text;
      scene.press({ hand: 0 });
      expect(said()).toMatch(/^\S+ of \S+ selected$/);
      scene.press({ hand: 1 });
      expect(said()).toMatch(/ selected, 2 in all$/);
      scene.press({ board: 0, spot: 5 });
      expect(said()).toBe('2 cards to Middle');
      scene.press({ board: 0, spot: 3 });
      scene.press({ board: 0, spot: 4 });
      scene.press({ hand: 0 });
      expect(said()).toBe('2 cards back in your hand');
    });
  });

  describe('the names of the rows', () => {
    const dealt = 'Ks Kd Kc Qh Qd 9c 8c 7c 6c 5c 4h 3h 2s'.split(' ') as Card[];
    const to = (scene: TableScene, card: Card, spot: number, board = 0) => { scene.press({ hand: scene.snapshot().cards.hand.indexOf(card) }); scene.press({ board, spot }); };
    it('follow the cards, and are read out once, when they change', () => {
      const { scene } = setUp(1, 1, { dealt }), look = scene.snapshot, said = () => look().said.text;
      to(scene, 'Ks', 0);
      expect([look().names, said()]).toEqual([[[null, null, null]], 'King of spades to Top 1']);
      to(scene, 'Kd', 1);
      expect([look().names, said()]).toEqual([[['Pair', null, null]], 'King of diamonds to Top 2. Top: Pair']);
      to(scene, 'Qh', 2);
      expect([look().names, said()]).toEqual([[['Pair', null, null]], 'Queen of hearts to Top 3']);
      scene.press({ hand: 0 }); // selecting says nothing about hands
      expect([look().names, said()]).toEqual([[['Pair', null, null]], 'King of clubs selected']);
      scene.press({ board: 0, spot: 2 });
      expect(look().names).toEqual([['Three of a kind', null, null]]);
      scene.press({ board: 0, spot: 0 }); scene.press({ board: 0, spot: 1 }); scene.press({ board: 0, spot: 3 });
      expect([look().names, said()]).toEqual([[[null, 'Pair', null]], '2 cards to Middle. Top: no name, Middle: Pair']);
    });
    it('never change the layout, and never leave the table', () => {
      const { scene, props } = setUp(1, 1, { dealt }), before = scene.snapshot().layout;
      to(scene, 'Ks', 0); to(scene, 'Kd', 1);
      scene.layout();
      expect(scene.snapshot().layout).toEqual(before);
      expect(vi.mocked(props.onArrange).mock.lastCall).toEqual([[['Ks', 'Kd', ...Array(11).fill(null)]]]);
    });
    it('of a foul are like any other', () => {
      const { scene } = setUp(1, 1, { dealt });
      ['Ks', 'Kd', 'Kc', 'Qh', 'Qd', '9c', '4h', '3h', '8c', '7c', '6c', '5c', '2s'].forEach((c, spot) => to(scene, c as Card, spot));
      expect(scene.snapshot()).toMatchObject({ complete: true, names: [['Three of a kind', 'Pair', 'High card']] });
      expect(scene.snapshot().said.text).toBe('2 of spades to Bottom 5. Bottom: High card');
    });
    it('each hand has its own, and while the rest is being filled only cards that have left the hand count', () => {
      const { scene, stage } = setUp(2, 0);
      stage.wait = () => new Promise(() => {});
      scene.fill();
      expect(scene.snapshot().complete).toBe(true);
      expect(scene.snapshot().names.flat().every((n) => n === null)).toBe(true);
      expect(scene.snapshot().said.text).toMatch(/Hand 1, .*Hand 2, /);
    });
  });

  it('sets only a full hand, and once', () => {
    const { scene, props } = setUp(1, 2, { deadline: Date.now() + 40_000 });
    fill(scene, 12);
    scene.setHand();
    expect(props.onSet).not.toHaveBeenCalled();
    fill(scene, 1);
    scene.setHand();
    scene.setHand();
    expect(props.onSet).toHaveBeenCalledTimes(1);
    expect(scene.snapshot().phase).toBe('wait');
  });

  it('goes back to arranging when the server never agrees that the hand is set', () => {
    vi.useFakeTimers();
    const { scene, props } = setUp(1, 1, { deadline: Date.now() + 40_000 });
    fill(scene);
    scene.setHand();
    vi.advanceTimersByTime(3000);
    scene.step(1 / 120);
    expect(scene.snapshot().phase).toBe('wait');
    vi.advanceTimersByTime(2000);
    scene.step(1 / 120);
    expect(scene.snapshot().phase).toBe('play');
    scene.setHand();
    scene.sync({ ...props, isSet: true });
    vi.advanceTimersByTime(9000);
    scene.step(1 / 120);
    expect(scene.snapshot().phase).toBe('wait');
    vi.useRealTimers();
  });

  describe.each([1, 2])('without a clock, %i board(s)', (boards) => {
    it('never runs out, warns or says anything about time', () => {
      vi.useFakeTimers();
      try {
        const { scene } = setUp(boards, 0, { deadline: null, hand: { cards: [], sort: null } });
        const at = scene.snapshot().layout!;
        expect(at.clock).toBeNull();
        fill(scene, 1);
        const said = scene.snapshot().said;
        for (let i = 0; i < 400; i++) { vi.setSystemTime(Date.now() + 1000); scene.step(1 / 60); }
        vi.setSystemTime(Date.now() + 86_400_000 * 9);
        scene.step(1 / 60);
        expect(scene.snapshot()).toMatchObject({ hot: false, said });
        expect(scene.snapshot().phase).toBe('play');
        expect(scene.seconds()).toBeNull();
      } finally { vi.useRealTimers(); }
    });
    it('comes back as it was left: cards, order and sort, with no second deal', () => {
      const onHand = vi.fn(), { scene, props } = setUp(boards, 0, { deadline: null, onHand, hand: { cards: [], sort: null } });
      scene.sortBy('suit');
      scene.press({ hand: 2 });
      scene.press({ board: 0, spot: 8 });
      const { cards } = scene.snapshot(), hand = onHand.mock.lastCall![0];
      expect(hand).toEqual({ cards: cards.hand, sort: 'suit' });
      const back = new TableScene({ ...props, boards: cards.boards as TableProps['boards'], hand }).snapshot();
      expect(back).toMatchObject({ phase: 'play', cards, sort: 'suit' });
    });
  });

  it('freezes when the clock ends, even with a card in the air', () => {
    vi.useFakeTimers();
    const { scene, props } = setUp(1, 1, { deadline: Date.now() + 5000 });
    const before = scene.snapshot().cards, at = scene.snapshot().layout!, [x, y] = handXY(at, 0, 13);
    scene.down(x, y, finger('pointerdown'));
    scene.move(200, 300, finger('pointermove'));
    expect(scene.snapshot().dragging).toBe(true);
    vi.advanceTimersByTime(5001);
    scene.step(1 / 120);
    scene.up(200, 300, finger('pointerup'));
    scene.press({ hand: 0 });
    scene.sortBy('rank');
    scene.clear();
    expect(scene.snapshot()).toMatchObject({ phase: 'over', dragging: false });
    expect(scene.snapshot().cards).toEqual(before);
    expect(props.onArrange).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('says once that someone went away, and never that they are set', () => {
    const { scene, props } = setUp(1, 2, { deadline: Date.now() + 40_000 });
    const away = { ...props, others: [seat(1), seat(2, { away: true, connected: false })] };
    scene.sync(away);
    const { said } = scene.snapshot();
    expect(said.text).toBe('P2 is away');
    scene.sync({ ...away, others: [seat(1), seat(2, { away: true, returning: true, set: true })] });
    expect(scene.snapshot().said.n).toBe(said.n);
  });

  it('carries on with the same deal, and starts over with a new one', () => {
    const { scene, props, stage } = setUp(1, 1, { deadline: Date.now() + 40_000 });
    fill(scene, 5);
    scene.leave();
    const again = new TableScene(props);
    again.enter(stage);
    expect(again.snapshot().phase).toBe('play');
    expect(again.snapshot().cards).toEqual(scene.snapshot().cards);
    const next = new TableScene({ ...props, dealId: 'another', deadline: Date.now() + 90_000 });
    expect(next.snapshot().phase).toBe('deal');
    expect(next.snapshot().cards.hand).toHaveLength(13);
  });
});

// Last: `setUp` counts its deals, and the tests above know theirs.
describe('open face', () => {
  it('placed cards never move, through random fingers and every turn, the extra one too', () => {
    let fewer = 0;
    for (let game = 0; game < 12; game++) {
      const roll = dice(game + 90), dealt = shuffle(DECK, roll).slice(0, 20), plan = OPEN_TURNS.pineapple;
      let set: Spots | null = null, before = emptySpots();
      const turnAt = (turn: number): TurnNow => turnNow(plan, turn, placedCount(before), dealt.slice(dealtIn(plan, 0, turn), dealtIn(plan, 0, turn + 1)));
      const propsAt = (turn: number, board: Spots) => {
        const fixed = board.filter((c) => c !== null), { now, place, least } = turnAt(turn);
        return { dealt: [...fixed, ...now], boards: [board] as [Spots], open: { turn, turns: turnsIn(plan, turn, placedCount(board)), place, least, fixed, fantasy: false } };
      };
      const { scene, props, u } = setUp(1, 0, { deadline: null, ...propsAt(0, before), hand: { cards: dealt.slice(0, 5), sort: null }, onSet: ([b]) => { set = b!; } }, game % 2 ? [390, 664] : [1280, 800]);
      for (let turn = 0; placedCount(before) < SPOT_COUNT; turn++) {
        const now = propsAt(turn, before);
        if (turn) scene.sync({ ...props, ...now, hand: undefined });
        // The deal waits for a clock that this stage does not have.
        (scene as unknown as { endDeal(): void }).endDeal();
        scene.layout();
        set = null;
        for (let i = 0; i < 700 || (!set && i < 20_000); i++) {
          const { cards, layout: at, complete, toPlace: missing, phase } = scene.snapshot(), n = cards.hand.length;
          expectAllThere(cards, now.dealt);
          before.forEach((c, spot) => { if (c && cards.boards[0]![spot] !== c) throw new Error('a placed card moved'); });
          if (phase === 'play') expect([missing, complete]).toEqual([toPlace(cards.boards[0]!, turnAt(turn)), isLegalTurn(cards.boards[0]!, before, turnAt(turn), true)]);
          const [x, y] = roll(6) === 0 ? [roll(u.W), roll(u.H)] : roll(2) && n ? handXY(at!, roll(n), n) : spotXY(at!, 0, roll(13)), kind = roll(100);
          if (kind < 30) scene.down(x, y, finger('pointerdown'));
          else if (kind < 55) scene.move(x, y, finger('pointermove'));
          else if (kind < 80) scene.up(x, y, finger('pointerup'));
          else if (kind < 94) scene.press(roll(2) ? { hand: roll(5) } : { board: 0, spot: roll(13) });
          else if (kind < 95) scene.sortBy('rank');
          else if (kind < 96) scene.clear();
          else if (kind < 97 && roll(5) === 0) { const was = missing; scene.fill(); if (was > 0 && phase === 'play' && scene.fills) expect(scene.snapshot().toPlace <= 0 || scene.snapshot().dragging).toBe(true); }
          else if (i > 690) scene.setHand();
          scene.step(1 / 60);
          if (set) break;
        }
        expect(isLegalTurn(set, before, turnAt(turn), true)).toBe(true);
        if (!turn && placedCount(set!) < 5) fewer++;
        before = set!;
      }
      expect(before.every(Boolean)).toBe(true);
    }
    expect(fewer).toBeGreaterThan(3); // some of the first five were thrown away
  });

  it('the button fills where nothing is chosen for you, and not where it would pick the discard', () => {
    const dealt = shuffle(DECK, dice(3)), at = (turn: number, n: number) => {
      const board = emptySpots().map((_, i) => (i < n ? dealt[i]! : null)), now = dealt.slice(20, turn ? 23 : 25), { place, least } = turnNow(OPEN_TURNS.pineapple, turn, n, now);
      return setUp(1, 0, { dealt: [...dealt.slice(0, n), ...now], boards: [board], deadline: null, hand: { cards: now, sort: null }, open: { turn, turns: turnsIn(OPEN_TURNS.pineapple, turn, n), place, least, fixed: dealt.slice(0, n), fantasy: false } }).scene;
    };
    const first = at(0, 0);
    first.fill();
    expect(first.snapshot()).toMatchObject({ toPlace: 0, complete: true, filling: true, cards: { hand: [] } });
    first.setHand(); // a second quick tap, while the cards fly
    expect(first.snapshot().phase).toBe('play');
    const two = at(1, 5), was = two.snapshot().cards;
    expect([two.fills, two.canFill()]).toEqual([false, false]);
    two.fill();
    expect(two.snapshot().cards).toBe(was);
    const one = at(5, 12); // a single spot, and still which one is the question
    expect([one.fills, one.canFill(), one.snapshot().toPlace]).toEqual([false, false, 1]);
  });

  it('with friends: waits, takes its turn, and never lets another’s clock end it', () => {
    const dealt = shuffle(DECK, dice(7)), me = dealt.slice(0, 17), board: Spots = emptySpots().map((_, i) => (i < 5 ? me[i]! : null)), theirs = emptySpots().with(0, dealt[20]!);
    const at = (turn: number, now: Card[], isSet: boolean, whose: number) => ({
      dealt: [...me.slice(0, 5), ...now], boards: [board] as [Spots], isSet, deadline: Date.now() + 20, clock: 30,
      open: { turn, turns: 5, place: 2, least: 2, fixed: me.slice(0, 5), fantasy: false, round: { deal: 1, dealer: 0, turn: whose, you: 0 } },
    });
    const { scene, props } = setUp(1, 1, at(1, [], true, 1));
    expect(scene.snapshot()).toMatchObject({ phase: 'wait', cards: { hand: [] } });
    // Their clock ends. That is nothing to do with you.
    scene.sync({ ...props, deadline: Date.now() - 5 });
    scene.step(1 / 60);
    expect(scene.snapshot().phase).toBe('wait');
    // They set a card, which is read out, and your cards come.
    const others = [seat(1, { board: theirs, placed: 1 })];
    scene.sync({ ...props, others });
    expect(scene.snapshot().said.text).toMatch(/^P1: .+ to Top 1$/);
    scene.sync({ ...props, ...at(1, me.slice(5, 8), false, 0), others, deadline: Date.now() + 30_000 });
    expect(scene.snapshot()).toMatchObject({ phase: 'deal', toPlace: 2, cards: { hand: me.slice(5, 8) } });
    (scene as unknown as { endDeal(): void }).endDeal();
    scene.layout();
    scene.press({ hand: 0 }); scene.press({ board: 0, spot: 8 });
    scene.press({ hand: 0 }); scene.press({ board: 0, spot: 9 });
    expect(scene.snapshot()).toMatchObject({ complete: true, toPlace: 0 });
    scene.setHand();
    expect(props.onSet).toHaveBeenCalledWith([board.with(8, me[5]!).with(9, me[6]!)]);
    expect(scene.snapshot().phase).toBe('wait');
  });
});
