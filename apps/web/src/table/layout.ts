import { rowOfSpot } from '@scoop/rules';
import { CH, CW } from '../kit/card.ts';
import { PETS_H } from './corner.ts';
import { highest } from './openBoards.ts';

/**
 * Where everything goes, in stage units (see Stage: 390 by 560 and up). Pure, so it can be checked at any size.
 * `scale` is how many screen pixels one unit is. Buttons need it to stay big enough to touch.
 */
export interface Rect { x: number; y: number; w: number; h: number }
export interface LayoutInput { W: number; H: number; scale: number; boards: 1 | 2; /** Dealt, for all boards together. */ cards: number; others: number; waiting: boolean; clock: boolean; /** Open face, a few cards at a time: no "Fill the rest", and "Take back" for Reset. */ turns?: boolean; /** Open face with friends: their boards stay in sight, large enough to read. */ showing?: boolean }
export interface Layout {
  /** `wide` is the computer layout. `tall` is phones and tablets held upright. */
  kind: 'tall' | 'wide';
  /** Both boards on screen at once, or one behind a tab. */
  tabs: Rect[] | null;
  /** The felt. In `wide` with one board it is an oval, otherwise a rectangle with a wooden top edge. */
  tables: Rect[];
  oval: boolean;
  /** Card size on the boards, and in the hand. */
  boardScale: number;
  handScale: number;
  /** Middle of each board's rows, across. */
  boardX: number[];
  /** Middle of the top row. */
  boardY: number;
  hand: { x: number; y: number; w: number; pitch: number; rowPitch: number; arc: number; turn: number; perRow: number; /** How far a selected card stands out, on a full-size card. */ lift: number; /** Rows it has room for, when fewer should sit in the middle of that room. */ middle: number };
  tray: Rect | null;
  panels: Rect[];
  /** Middle of the clock. `box` is its frame, when it has one. null without a clock: its room goes to what is beside it. */
  clock: { x: number; y: number; box: Rect | null } | null;
  /** Right edge of the row names, from the middle of the board. */
  labels: { x: number; size: number } | null;
  /** Alone on a computer: the lamp's middle, and the cat's shelf, steam included. */
  lamp: number | null;
  shelf: Rect | null;
  /** Drawn in HTML. */
  you: Rect;
  guide: Rect;
  bar: Rect;
  setWidth: number;
  /** On a computer, or a tablet on its side: the buttons together in the middle of the bar, the line of text left of them, the clock right of them. null on a phone on its side, which keeps the older bar. */
  keys: { reset: Rect; sort: Rect; fill: Rect; set: Rect; status: Rect; /** The line while waiting: only Edit hand is left, so it has more room. */ waiting: Rect } | null;
  /** Tall only: one line above the buttons. In `wide` it is in the bar. */
  status: Rect | null;
}

export const PITCH_X = 64;
export const PITCH_Y = 93;
/** Three rows, from the top of the first card to the bottom of the last. */
const ROWS = PITCH_Y * 2 + CH;
const FIVE = PITCH_X * 4 + CW;
const RIM = 12;
export const WIDE_FROM = 730;
/** Screen pixels. A phone on its side is lower than this. */
const DESK_FROM = 500;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

export function layoutTable(input: LayoutInput): Layout {
  return input.W >= WIDE_FROM ? wide(input) : tall(input);
}

/** Friends' boards on a phone: this much of the room, in stage units at least and at most. With the 14 cards of Fantasyland there is less, and a touch shows one large. */
const SHOWN = { of: 0.31, least: 112, most: 224 };

function tall({ W, H, scale, boards, cards, others, waiting, clock, showing = false }: LayoutInput): Layout {
  const touch = 44 / scale, guideW = Math.max(62, 66 / scale), two = boards === 2, away = waiting && others > 0 && !showing;
  const head = Math.max(50, touch + 8), foot = 68 / scale, line = Math.max(20, 18 / scale), bottom = H - foot - line;
  const bar = { x: 12, y: H - foot + 8 / scale, w: W - 24, h: 48 / scale };
  const status = { x: 12, y: bottom + 4, w: W - 24, h: line }; // clear of the table's edge
  let top = head;
  let tabs: Rect[] | null = null, panels: Rect[] = [];
  if (two) {
    const w = (W - 32) / 2;
    tabs = [0, 1].map((i) => ({ x: 12 + i * (w + 8), y: head, w, h: touch }));
    top = head + touch + 8;
  } else if (away) {
    const h = clamp((bottom - head - 224) / others - 10, 62, 124), w = Math.min(W - 28, 420);
    panels = Array.from({ length: others }, (_, i) => ({ x: (W - w) / 2, y: head + 4 + i * (h + 10), w, h }));
    top = head + 4 + others * (h + 10) + 2;
  } else if (others && showing) {
    const most = (w: number) => Math.min(SHOWN.most, highest(w)), gap = others > 2 ? 7 : 10, w = Math.min(250, (W - 16 - (others - 1) * gap) / others);
    const left = (W - others * w - (others - 1) * gap) / 2, h = Math.min(most(w), Math.max((bottom - head) * (cards > 5 ? 0.24 : SHOWN.of), cards > 5 ? 92 : SHOWN.least));
    panels = Array.from({ length: others }, (_, i) => ({ x: left + i * (w + gap), y: head + 3, w, h }));
    top = head + h + 14;
  } else if (others) {
    const h = clamp(62 + (H - 664) * 0.18, 60, 96), w = Math.min(190, (W - 24 - (others - 1) * 10) / others);
    const left = (W - others * w - (others - 1) * 10) / 2;
    panels = Array.from({ length: others }, (_, i) => ({ x: left + i * (w + 10), y: head + 3, w, h }));
    top = head + h + 14;
  }

  // The board and the hand share what is left. First the hand's rows move closer, then all cards shrink.
  // Never so close that a card hides the suit of the one behind it. More cards overlap more in the same two rows. With 34 a fourth row is easier to touch than twelve in one.
  const start = top + RIM + 4, room = bottom - start - 6, widest = Math.min(1.25, (W - 24) / FIVE);
  // Open face has five at most, which lie side by side.
  const rows = !two ? (cards > 5 ? 2 : 1) : cards > 30 ? 4 : 3, perRow = Math.ceil(cards / rows), hs = two ? 0.7 : 1, least = two ? 58 : 54, most = two ? 84 : 72, ends = (perRow - 1) / 2, flat = two || rows === 1, arc = flat ? 0 : 14.4 / ends ** 2, sag = flat ? 0 : 15, air = 12;
  const handSize = (pitch: number) => (CH + pitch * (rows - 1) + sag) * hs;
  const s = away ? Math.min(1, room / ROWS) : Math.min(widest, (room - air) / (ROWS + handSize(least)));
  const rowPitch = away ? least : clamp(((room - air) / s - ROWS - (CH + sag) * hs) / hs / Math.max(1, rows - 1), least, most);
  const spare = Math.max(0, room - (ROWS + handSize(rowPitch)) * s - air);
  const gap = away ? 0 : Math.min(18, spare * 0.15), boardY = start + gap + (away ? Math.max(0, room - ROWS * s) / 2 : 0) + (CH / 2) * s;
  const under = boardY + (ROWS - CH / 2) * s, handY = under + air + (bottom - under - air - 4 - handSize(rowPitch) * s) * 0.5 + (CH / 2) * hs * s;
  const cardW = CW * hs * s;
  return {
    kind: 'tall', tabs, oval: false, tray: null, panels, status, bar,
    tables: [{ x: 0, y: top, w: W, h: bottom - top }],
    boardScale: s, handScale: hs * s,
    boardX: two ? [W / 2, W / 2] : [W / 2], boardY,
    // The feel test's hand: 53 apart, never wider than 320 plus a card.
    hand: { x: W / 2, y: handY, w: Math.min(W - 16, 340 * widest + cardW), pitch: (rows === 1 ? PITCH_X : 53) * (two ? 0.8 : 1) * s, rowPitch: rowPitch * hs * s, arc: arc * s, turn: flat ? 0 : 0.066 / ends, perRow, middle: 0,
      // Where the two lines are close, less: a lifted card must leave the rank behind it in sight.
      lift: clamp(rowPitch - 46, 9, 14) },
    clock: clock ? { x: others ? W / 2 + 8 : W - 12 - guideW - 48, y: head / 2 + 2, box: null } : null,
    labels: W / 2 - (FIVE / 2) * s > 66 ? { x: -(FIVE / 2) * s - 14, size: 20 } : null,
    you: { x: 14, y: 4, w: others ? W / 2 - 50 : W - guideW - (clock ? 116 : 36), h: head - 6 },
    guide: { x: W - 12 - guideW, y: 3, w: guideW, h: touch },
    setWidth: 0, keys: null, lamp: null, shelf: null,
  };
}

function wide({ W, H, scale, boards, cards, others, clock, turns = false, showing = false }: LayoutInput): Layout {
  const guideBottom = Math.max(8, (50 - 44 / scale) / 2) + Math.max(33, 44 / scale) + 14;
  const desk = H * scale >= DESK_FROM; // there the rows have no names
  const touch = 44 / scale, guideW = Math.max(96, 100 / scale), two = boards === 2, barH = Math.max(34, touch), grow = clamp(H / 560, 1, 1.25);
  const handScale = two ? 0.76 * grow : grow, trayH = (two ? CH + 72 : CH + 12) * handScale;
  const tray = { x: 20, y: H - 8 - trayH, w: W - 40, h: trayH }, bar = { x: 20, y: tray.y - 8 - barH, w: W - 40, h: barH };
  const board = two || !others ? 210 : 0; // the solo chalkboard
  const under = Math.max(52, touch + 14);
  const table = two ? { x: 0, y: under, w: W, h: bar.y - 12 - under } : { x: 56, y: 40, w: W - 112, h: bar.y - 10 - 40 };
  // Friends' boards take the sides, so your own goes between them and has the whole height.
  const seats = showing && others > 0, roomy = clamp((W - FIVE * 1.13 - 150) / 2 - 20, 150, 300);
  if (seats) { table.x = roomy + 30; table.w = W - table.x * 2; }
  if (!two && board) { table.x = board + 14; table.w = W - table.x - 16; }
  const top = two ? table.y + 18 : others && !seats ? 94 : table.y + 34, room = table.y + table.h - (two ? 10 : 22) - top;
  const half = (W - 36) / 2, fits = (half - 92) / FIVE, s = Math.min(seats ? Math.min(1.5, (table.w - 60) / FIVE) : 1.5, room / ROWS, two ? (!desk && fits > 0.9 ? fits : (half - 28) / FIVE) : 1.5);
  const tables = two ? [0, 1].map((i) => ({ x: 12 + i * (half + 12), y: table.y, w: half, h: table.h })) : [table];
  const tight = !desk && !two && table.w / 2 - (FIVE / 2) * s < 116; // the row names need room beside the rail
  const labelled = !desk && !seats && (!two || half - FIVE * s > 91);
  const boardX = two ? tables.map((t) => (labelled ? t.x + t.w - 14 - (FIVE / 2) * s : t.x + t.w / 2)) : [table.x + table.w / 2 + (tight ? 14 : 0)];
  const side = Math.min(150, boardX[0]! - (FIVE / 2) * s - (desk ? 36 : 92)), middle = 40 + (bar.y - 50) * 0.5;
  const seat = { left: { x: 11, y: middle - 74, w: side, h: 132 }, top: { x: W / 2 - 151, y: 10, w: 302, h: 76 }, right: { x: W - 11 - side, y: middle - 74, w: side, h: 132 } };
  const sides = (n: number, right: boolean): Rect[] => {
    const from = right ? guideBottom : 82, free = bar.y - 16 - from, h = Math.min(230, highest(roomy), (free - 12 * (n - 1)) / n);
    return Array.from({ length: n }, (_, i) => ({ x: right ? W - 14 - roomy : 14, y: from + (free - h * n - 12 * (n - 1)) / 2 + i * (h + 12), w: roomy, h }));
  };
  const chalk = { x: 20, y: 20, w: 184, h: 258 }, feet = Math.min(bar.y - 9, chalk.y + chalk.h + 150), alone = !two && !others;
  const shelf = alone && feet - PETS_H >= chalk.y + chalk.h + 12 ? { x: 17, y: feet - PETS_H, w: 190, h: PETS_H } : null;
  const setWidth = two ? Math.max(140, 112 / scale) : 124, clockW = 104;
  const keys = desk ? deskKeys(bar, W, scale, two || turns, setWidth, !turns) : null;
  const box = { x: keys ? keys.set.x + setWidth + 14 : bar.x + bar.w - setWidth - 14 - clockW, y: bar.y + 1, w: clockW, h: barH - 2 };
  return {
    kind: 'wide', tabs: null, oval: !two, tables, tray, bar, setWidth, keys, status: null,
    boardScale: s, handScale, boardX, boardY: top + Math.max(0, room - ROWS * s) / 2 + (CH / 2) * s,
    hand: { x: W / 2, y: tray.y + (two ? 7 : 10) + (CH / 2) * handScale, w: tray.w - 20, pitch: PITCH_X * handScale, rowPitch: 62 * handScale, arc: 0, turn: 0, perRow: Math.ceil(cards / boards), middle: two ? 2 : 0, lift: 7 /* the buttons are right above */ },
    panels: seats ? [...sides(1, false), ...(others > 1 ? sides(others - 1, true) : [])] : others === 1 ? [seat.top] : others === 2 ? [seat.left, seat.right] : others === 3 ? [seat.left, seat.top, seat.right] : [],
    clock: clock ? { x: box.x + box.w / 2, y: box.y + box.h / 2, box } : null,
    labels: labelled ? { x: -(FIVE / 2) * s - 14, size: two || tight ? 17 : 24 } : null,
    you: two ? { x: 14, y: 8, w: W - guideW - 54, h: 34 } : others ? { x: 11, y: 11, w: 190, h: 60 } : chalk,
    lamp: alone ? table.x + table.w / 2 : null, shelf,
    guide: { x: W - 14 - guideW, y: Math.max(8, (50 - touch) / 2), w: guideW, h: Math.max(33, touch) },
  };
}

/** Reset stands apart, at the far end from Set hand. Widths are for the longer words, so nothing moves when they change. */
function deskKeys(bar: Rect, W: number, scale: number, long: boolean, set: number, filled: boolean): NonNullable<Layout['keys']> {
  const pad = clamp((W - 747) / 10 + 16, 16, 26), wide = (word: number) => word * Math.max(1, 1 / scale) + pad, near = 9, apart = 22, beside = 14;
  const widths = [wide(long ? 69 : 37), wide(80), filled ? wide(72) : 0, set], gaps = [apart, near, filled ? near : 0, 0];
  let x = (W - widths.reduce((a, b) => a + b) - gaps.reduce((a, b) => a + b)) / 2;
  const [reset, sort, fill, main] = widths.map((w, i) => { const r = { ...bar, x, w }; x += w + gaps[i]!; return r; }) as [Rect, Rect, Rect, Rect];
  return { reset, sort, fill, set: main, status: { ...bar, w: reset.x - beside - bar.x }, waiting: { ...bar, w: main.x - beside - bar.x } };
}

/** Middle of a spot. */
export function spotXY(l: Layout, board: number, spot: number): [x: number, y: number] {
  const row = rowOfSpot(spot), column = row === 0 ? spot : (spot - 3) % 5, last = row === 0 ? 2 : 4;
  return [l.boardX[board]! + (column - last / 2) * PITCH_X * l.boardScale, l.boardY + row * PITCH_Y * l.boardScale];
}

/** Room for the longest name of a hand, "Three of a kind", in letter sizes. It is about 5.25 wide, and not every browser measures the same. */
export const LONGEST_NAME = 5.4;
/**
 * Where the name of a row's hand goes, for the longest one: over the bottom edge of the cards, where they show nothing
 * that matters, and into the gap below. So the cards keep their size. `size` is the letters': small enough to leave the
 * suits in sight, but never under 14 screen pixels. On the smallest screens that takes the very tip of a suit.
 */
export function nameBox(l: Layout, board: number, row: number, scale: number): Rect & { size: number } {
  const k = l.boardScale, size = Math.max(14 / scale, Math.min(17, 20 * k - 2)), w = LONGEST_NAME * size + 12, h = size + 2;
  return { x: l.boardX[board]! - w / 2, y: l.boardY + (row * PITCH_Y + CH / 2 + 6) * k - h, w, h, size };
}

/** Middle and turn of card `i` of `count` in the hand. */
export function handXY(l: Layout, i: number, count: number): [x: number, y: number, turn: number] {
  const h = l.hand, rows = Math.max(1, Math.ceil(count / h.perRow));
  // The upper rows take the extra cards, as in the feel test.
  const each = Math.floor(count / rows), extra = count % rows;
  let row = 0, first = 0;
  for (; row < rows - 1 && i >= first + each + (row < extra ? 1 : 0); row++) first += each + (row < extra ? 1 : 0);
  const inRow = each + (row < extra ? 1 : 0), u = i - first - (inRow - 1) / 2;
  const pitch = Math.min(h.pitch, (h.w - CW * l.handScale) / Math.max(1, inRow - 1));
  return [h.x + u * pitch, h.y + (row + Math.max(0, h.middle - rows) / 2) * h.rowPitch + u * u * h.arc, u * h.turn];
}
export const inside = (r: Rect, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** What a hold here is about. The hand has the tray, or on a phone everything under the bottom row. */
export function zoneAt(l: Layout, x: number, y: number): 'hand' | 'table' | null {
  if (l.tray) { if (inside(l.tray, x, y)) return 'hand'; }
  else if (inside(l.tables[0]!, x, y) && y > l.boardY + (PITCH_Y * 2 + CH / 2) * l.boardScale + 6) return 'hand';
  return l.tables.some((t) => inside(t, x, y)) ? 'table' : null;
}
