import { describe, expect, it, vi } from 'vitest';
import { DECK, shuffle, valueOf, type Card } from 'poker-hands';
import type { SeatView } from '@scoop/protocol';
import { emptySpots, SPOT_COUNT, type Spots } from '@scoop/rules';
import type { Stage } from '../src/kit/index.ts';
import { arrange, cardAt, clearBoards, emptyCount, fillRest, isComplete, nextFree, place, sortHand, spotOf, toHand, type Arrangement } from '../src/table/arrangement.ts';
import { handXY, layoutTable, spotXY, type Rect } from '../src/table/layout.ts';
import { HOLD, Press } from '../src/table/hold.ts';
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
          a = toHand(a, card, index);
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
    expect([full.hand, emptyCount(full)]).toEqual([dealt.slice(13), 0]);
    const out = full.boards[0]![4]!, swapped = place(full, full.hand[2]!, { board: 0, spot: 4 });
    expect(isComplete(swapped)).toBe(true);
    expect(swapped.hand).toEqual([dealt[13], dealt[14], out, dealt[16]]);
    const short = toHand(full, out);
    expect([isComplete(short), emptyCount(short), short.hand.length]).toEqual([false, 1, 5]);
  });

  it('ignores moves that make no sense', () => {
    const a = arrange(DECK.slice(0, 13), [emptySpots()]);
    expect(place(a, 'Ac', { board: 0, spot: 0 })).toBe(a);
    expect(place(a, a.hand[0]!, { board: 1, spot: 0 })).toBe(a);
    expect(place(a, a.hand[0]!, { board: 0, spot: 13 })).toBe(a);
    expect(toHand(a, 'Ac')).toBe(a);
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

describe('fill the rest', () => {
  it.each([[1, 13], [1, 15], [1, 17], [2, 13], [2, 15], [2, 17]])('puts the hand, left to right, where taps would have put it, and moves nothing else: %i board(s), %i cards each', (n, each) => {
    for (let game = 0; game < 100; game++) {
      const roll = dice(game + n * 1000), dealt = shuffle(DECK, roll).slice(0, n * each);
      let a = arrange(dealt, boardsOf(n));
      for (let i = roll(n * 13 + 1); i > 0; i--) a = place(a, dealt[roll(dealt.length)]!, { board: roll(n), spot: roll(13) });
      if (roll(2)) a = sortHand(a, roll(2) ? 'rank' : 'suit');
      const board = roll(n), full = fillRest(a, board);
      let taps = a, on = board;
      for (const card of a.hand) { const to = nextFree(taps, on, [0, 1]); if (!to) break; taps = place(taps, card, to); on = to.board; }
      expect(full).toEqual(taps);
      expect(isComplete(full)).toBe(true);
      expect(full.hand).toEqual(a.hand.slice(a.hand.length - n * (each - 13)));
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

describe('layout', () => {
  const cases = SIZES.flatMap(([w, h]) => [[1, 0], [1, 1], [1, 2], [1, 3], [2, 0]].flatMap(([b, o]) => [13, 15, 17].flatMap((each) => [false, true].map((waiting) => [w, h, b, each, o, waiting] as const))));
  it.each(cases)('%i by %i, %i board(s), %i cards each, %i others, waiting %s: all on screen, nothing on top of anything', (w, h, boards, each, others, waiting) => {
    const u = units(w, h), at = layoutTable({ ...u, boards: boards as 1 | 2, cards: boards! * each, others: others!, waiting, clock: others! > 0 });
    const around = (x: number, y: number, k: number): Rect => ({ x: x - 29 * k, y: y - 43 * k, w: 58 * k, h: 86 * k });
    const hits = (a: Rect, b: Rect) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
    const spots = Array.from({ length: at.tabs ? 1 : boards! }, (_, b) => Array.from({ length: 13 }, (_, s) => around(...spotXY(at, b, s), at.boardScale))).flat();
    const away = waiting && others! > 0 && at.kind === 'tall', count = boards! * each;
    const hand = away ? [] : Array.from({ length: count }, (_, i) => { const [x, y] = handXY(at, i, count); return around(x, y, at.handScale); });
    const fixed = [at.guide, at.bar, ...at.panels, ...(at.tabs ?? []), ...(at.status ? [at.status] : []), ...(at.shelf ? [at.shelf] : [])];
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
    if (boards === 1) expect(hits(at.guide, at.you)).toBe(false);
    if (at.shelf) for (const r of [at.you, at.tables[0]!]) expect(hits(r, at.shelf)).toBe(false);
    if (boards === 1 && !others && at.kind === 'wide' && h >= 390) expect(at.shelf).not.toBeNull();
    // Buttons stay big enough to touch.
    for (const r of [at.guide, at.bar, ...(at.tabs ?? [])]) expect(r.h * u.scale).toBeGreaterThanOrEqual(43.9);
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
    }
  });

  const fill = (scene: TableScene, n = 13) => { for (let i = 0; i < n; i++) { scene.press({ hand: 0 }); scene.press({ hand: 0 }); } };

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

  describe('holding', () => {
    /** One hand of 15 on a phone, cards at rest. */
    function table(placed = 0, each = 15) {
      const { scene, props } = setUp(1, 1, {}, [390, 844], each), look = scene.snapshot;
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

    it('on the hand fills the rest, touches nothing before that, and letting go is not a tap', () => {
      const { look, wait, card, down, up } = table(4), before = look(), at = card(2);
      down(at);
      wait(HOLD.full - 20);
      expect(look()).toBe(before); // not even a card lifted
      wait(40);
      const { cards } = look();
      expect(isComplete(cards)).toBe(true);
      expect(cards).toEqual(fillRest(before.cards, 0));
      up(at);
      expect(look()).toMatchObject({ cards, picked: null, dragging: false });
    });

    it.each(['a card', 'the felt'])('on the table asks, starting on %s, and the answer decides', (where) => {
      const { scene, look, wait, spot, gap, down, up } = table(13), before = look().cards, at = where === 'a card' ? spot(4) : gap();
      down(at); wait(HOLD.full + 20);
      expect(look()).toMatchObject({ asking: true, cards: before });
      up(at);
      expect(look()).toMatchObject({ asking: true, cards: before, picked: null });
      down(at); up(at); // beside the question: no, and nothing else
      expect(look()).toMatchObject({ asking: false, cards: before });
      down(at); wait(HOLD.full + 20); up(at);
      scene.answer(true);
      expect(look().cards.hand).toHaveLength(15);
    });

    it.each([0, 300, 500, HOLD.full - 10])('moving after %i ms is a drag', (ms) => {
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

    it('survives a small slip', () => {
      const { look, wait, card, down, move } = table(), at = card(3);
      down(at); wait(300); move(at, 5); wait(HOLD.full - 280);
      expect(look().complete).toBe(true);
    });

    it('let go early is a tap, and let go later is nothing', () => {
      const { look, wait, card, down, up } = table(), at = card(3);
      down(at); wait(HOLD.tap + 20); up(at); wait(1000);
      expect(look().cards.hand).toHaveLength(15);
      down(at); wait(HOLD.tap - 20); up(at);
      expect(look().cards.hand).toHaveLength(14);
    });

    it('two quick taps are two taps', () => {
      const { look, wait, card, down, up } = table(), at = card(3);
      for (let i = 0; i < 2; i++) { down(at); wait(40); up(at); wait(100); }
      expect(look().cards.hand).toHaveLength(13);
      expect(look()).toMatchObject({ asking: false, filling: false });
    });

    it.each(['second finger on the table', 'second finger elsewhere', 'pointercancel', 'something over the table', 'another card moved by keyboard'])('is cancelled by: %s', (what) => {
      const { scene, look, wait, card, gap, down, up } = table(1), at = card(3);
      down(at); wait(300);
      if (what === 'second finger on the table') down(gap(), 2);
      else if (what === 'second finger elsewhere') scene.otherFinger(2);
      else if (what === 'pointercancel') up(at, 'pointercancel');
      else if (what === 'something over the table') scene.forgetPress();
      else { scene.press({ hand: 0 }); scene.press({ hand: 0 }); }
      const { cards } = look();
      wait(1000); up(at);
      expect(look()).toMatchObject({ cards, asking: false, picked: null });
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

    it('does nothing where there is nothing to do: cards left over, and an empty table', () => {
      const full = table(13), left = full.card(0), { cards } = full.look();
      full.down(left); full.wait(HOLD.full + 50); full.up(left);
      expect(full.look()).toMatchObject({ cards, picked: null, asking: false });
      const empty = table(0), felt = empty.gap();
      empty.down(felt); empty.wait(HOLD.full + 50); empty.up(felt);
      expect(empty.look()).toMatchObject({ asking: false });
      expect(empty.look().cards.hand).toHaveLength(15);
    });

    it('keeps a leftover card that was already picked up', () => {
      const { scene, look, wait, card, spot, down, up } = table(13);
      down(card(0)); up(card(0)); wait(500);
      const { picked } = look();
      expect(picked).not.toBeNull();
      down(spot(4)); wait(HOLD.full + 20); up(spot(4));
      expect(look()).toMatchObject({ asking: true, picked });
      scene.answer(false);
      expect(look().picked).toBe(picked);
    });

    it('shows a ring only after a moment, and only where a hold does something', () => {
      const press = new Press(1, 0, 0, true), nothing = new Press(1, 0, 0, false);
      press.step((HOLD.show - 10) / 1000); nothing.step((HOLD.show - 10) / 1000);
      expect([press.progress, nothing.progress]).toEqual([null, null]);
      press.step(0.02); nothing.step(0.02);
      expect(press.progress).toBeCloseTo(0.02, 1);
      expect(nothing.progress).toBeNull();
      expect(press.step(1)).toBe(true);
      expect(press.step(1)).toBe(false); // once
      expect([press.progress, press.isTap]).toEqual([null, false]);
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
      expect(look().picked).toBe(b);
      tap(...leftover(1)); // again: down
      expect(look().picked).toBeNull();
      tap(...leftover(1));
      tap(...leftover(0)); // the other one instead
      expect(look().picked).toBe(a);
      tap(...spot(6));
    }
    expect(look().cards.boards[0]![6]).toBe(a);
    expect(look().cards.hand).toEqual([x, b]);
    expect(look()).toMatchObject({ complete: true, picked: null });
    // The other way round: take one back, and the next tap in the hand fills its place.
    wait(500); settle();
    tap(...spot(6));
    expect(look()).toMatchObject({ complete: false });
    const free = handXY(look().layout!, 1, 3);
    tap(free[0], free[1]);
    expect(look()).toMatchObject({ complete: true });
    expect(look().cards.boards[0]![6]).toBe(b);
    const now = look().cards;
    scene.setHand();
    expect(vi.mocked(props.onSet).mock.lastCall![0]).toEqual(now.boards);
    vi.useRealTimers();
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
        scene.press({ hand: 0 });
        scene.press({ hand: 0 });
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
      scene.press({ hand: 2 });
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
