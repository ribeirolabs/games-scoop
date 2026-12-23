import { rowOfSpot } from '@scoop/rules';
import { CH, CW } from '../kit/card.ts';
import { PETS_H } from './corner.ts';

/**
 * Where everything goes, in stage units (see Stage: 390 by 560 and up). Pure, so it can be checked at any size.
 * `scale` is how many screen pixels one unit is. Buttons need it to stay big enough to touch.
 */
export interface Rect { x: number; y: number; w: number; h: number }
/**
 * On trial, only in the table demo: where the buttons go once there is a "Fill the rest".
 * d: Reset and Fill the rest are on the felt, either side of the top row. e: the same, with Fill at the bottom.
 * f: no buttons for them at all. Two quick taps on the table reset it, two on the hand fill the rest. g: the same, plus a small reset icon.
 * a: sorting moves next to the hand. b: one big button, fill and then set. c: one sort button that switches.
 */
export type Bar = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';
/** The two-tap trials. */
export const byTaps = (trial?: Bar): boolean => trial === 'f' || trial === 'g';
export interface LayoutInput { W: number; H: number; scale: number; boards: 1 | 2; others: number; waiting: boolean; trial?: Bar | undefined }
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
  hand: { x: number; y: number; w: number; pitch: number; rowPitch: number; arc: number; turn: number; perRow: number; /** Rows it has room for, when fewer should sit in the middle of that room. */ middle: number };
  tray: Rect | null;
  panels: Rect[];
  /** Middle of the clock. `box` is its frame, when it has one. */
  clock: { x: number; y: number; box: Rect | null };
  /** Right edge of the row names, from the middle of the board. */
  labels: { x: number; size: number } | null;
  /** Alone on a computer: the lamp's middle, and the cat's shelf, steam included. */
  lamp: number | null;
  shelf: Rect | null;
  /** Drawn in HTML. */
  you: Rect;
  guide: Rect;
  bar: Rect;
  /** On the felt, beside the top row. With two boards side by side they stand at the outer ends: they work on both. */
  reset: Rect | null;
  fill: Rect | null;
  setWidth: number;
  /** `wide` only: the fill button, between the clock and Set hand. 0 when it is not there. */
  fillWidth: number;
  /** Trial a: the buttons that belong to the hand. */
  sorts: Rect | null;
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
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

export function layoutTable(input: LayoutInput): Layout {
  const at = input.W >= WIDE_FROM ? wide(input) : tall(input), { trial } = input;
  if (trial === 'g') {
    const felt = onFelt(at, input), r = felt.reset, w = Math.max(44 / input.scale, 40);
    return { ...at, labels: felt.labels, reset: r && { x: r.x + r.w - Math.min(w, r.w), y: r.y, w: Math.min(w, r.w), h: r.h } };
  }
  return trial === 'd' || trial === 'e' ? { ...at, ...onFelt(at, input), ...(trial === 'e' && { fill: null }) } : at;
}

/** Size of the words on buttons, in stage units. The same sum as in arrange.css. */
export const wordSize = (scale: number): number => clamp(18 * scale, 18, 26) / scale;

/** The top row is two cards shorter than the others. That leaves felt on both sides, as wide as one card and its gap. */
function onFelt(at: Layout, { W, scale, waiting }: LayoutInput): Pick<Layout, 'reset' | 'fill' | 'labels'> {
  const k = at.boardScale, touch = 44 / scale, size = wordSize(scale), near = (PITCH_X + CW / 2) * k + 5, wide = at.kind === 'wide';
  const h = Math.min(Math.max(touch, size * 2 + 14), Math.max(touch, CH * k)), y = at.boardY - Math.max(h / 2, h - (CH / 2) * k), most = Math.max(100 / scale, size * 4.6);
  const left = at.boardX[0]!, right = at.boardX.at(-1)!;
  // On the left it stops before the row names. On the right only the edge of the table is in the way.
  // Next to very small cards the names move over a little.
  const names = at.labels && { ...at.labels, x: Math.min(at.labels.x, -(near + Math.max(touch, size * 2.5) + 7)) };
  const roomL = (names ? -names.x - 7 : left - 10) - near, roomR = (wide ? Math.max((FIVE / 2) * k + 3, near + size * 3.4) : W - right - 10) - near;
  const w = Math.min(most, roomL, roomR);
  if (waiting) return { reset: null, fill: null, labels: names };
  return { reset: { x: left - near - w, y, w, h }, fill: { x: right + near, y, w, h }, labels: names };
}

function tall({ W, H, scale, boards, others, waiting, trial }: LayoutInput): Layout {
  const touch = 44 / scale, guideW = Math.max(62, 66 / scale), two = boards === 2, away = waiting && others > 0;
  const head = Math.max(50, touch + 8), foot = 68 / scale, line = Math.max(20, 18 / scale), bottom = H - foot - line;
  const bar = { x: 12, y: H - foot + 8 / scale, w: W - 24, h: 48 / scale };
  const status = { x: 12, y: bottom, w: W - 24, h: line };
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
  } else if (others) {
    const h = clamp(62 + (H - 664) * 0.18, 60, 96), w = Math.min(190, (W - 24 - (others - 1) * 10) / others);
    const left = (W - others * w - (others - 1) * 10) / 2;
    panels = Array.from({ length: others }, (_, i) => ({ x: left + i * (w + 10), y: head + 3, w, h }));
    top = head + h + 14;
  }

  // The board and the hand share what is left. First the hand's two rows move closer, then all cards shrink.
  const start = top + RIM + 4, room = bottom - start - 6, widest = Math.min(1.25, (W - 24) / FIVE);
  const perRow = two ? 9 : 7, rows = two ? 3 : 2, hs = two ? 0.7 : 1, least = two ? 44 : 54, most = two ? 84 : 72, arc = two ? 0 : 1.6, sag = two ? 0 : 15;
  const strip = trial === 'a' && !away, air = 12 + (strip ? touch + 12 : 0);
  const handSize = (pitch: number) => (CH + pitch * (rows - 1) + sag) * hs;
  const s = away ? Math.min(1, room / ROWS) : Math.min(widest, (room - air) / (ROWS + handSize(least)));
  const rowPitch = away ? least : clamp(((room - air) / s - ROWS - (CH + sag) * hs) / hs / (rows - 1), least, most);
  const spare = Math.max(0, room - (ROWS + handSize(rowPitch)) * s - air);
  const gap = away ? 0 : Math.min(18, spare * 0.15), boardY = start + gap + (away ? Math.max(0, room - ROWS * s) / 2 : 0) + (CH / 2) * s;
  const under = boardY + (ROWS - CH / 2) * s, handY = under + air + (bottom - under - air - 4 - handSize(rowPitch) * s) * 0.5 + (CH / 2) * hs * s;
  const cardW = CW * hs * s, sorts = strip ? { x: 12, y: handY - (CH / 2) * hs * s - 12 - touch, w: W - 24, h: touch } : null;
  return {
    kind: 'tall', tabs, oval: false, tray: null, panels, status, bar,
    tables: [{ x: 0, y: top, w: W, h: bottom - top }],
    boardScale: s, handScale: hs * s,
    boardX: two ? [W / 2, W / 2] : [W / 2], boardY,
    // The feel test's hand: 53 apart, never wider than 320 plus a card.
    hand: { x: W / 2, y: handY, w: Math.min(W - 16, 340 * widest + cardW), pitch: 53 * (two ? 0.8 : 1) * s, rowPitch: rowPitch * hs * s, arc: arc * s, turn: two ? 0 : 0.022, perRow, middle: 0 },
    clock: { x: others ? W / 2 + 8 : W - 12 - guideW - 48, y: head / 2 + 2, box: null },
    labels: W / 2 - (FIVE / 2) * s > 66 ? { x: -(FIVE / 2) * s - 14, size: 20 } : null,
    you: { x: 14, y: 4, w: others ? W / 2 - 50 : W - guideW - 116, h: head - 6 },
    guide: { x: W - 12 - guideW, y: 3, w: guideW, h: touch },
    reset: null, fill: null, setWidth: 0, fillWidth: 0, sorts, lamp: null, shelf: null,
  };
}

function wide({ W, H, scale, boards, others, trial }: LayoutInput): Layout {
  const touch = 44 / scale, guideW = Math.max(96, 100 / scale), two = boards === 2, barH = Math.max(34, touch), grow = clamp(H / 560, 1, 1.25);
  const handScale = two ? 0.76 * grow : grow, trayH = (two ? CH + 72 : CH + 12) * handScale;
  const tray = { x: 20, y: H - 8 - trayH, w: W - 40, h: trayH }, bar = { x: 20, y: tray.y - 8 - barH, w: W - 40, h: barH };
  const board = two || !others ? 210 : 0; // the solo chalkboard
  const under = Math.max(52, touch + 14);
  const table = two ? { x: 0, y: under, w: W, h: bar.y - 12 - under } : { x: 56, y: 40, w: W - 112, h: bar.y - 10 - 40 };
  if (!two && board) { table.x = board + 14; table.w = W - table.x - 16; }
  const top = two ? table.y + 18 : others ? 94 : table.y + 34, room = table.y + table.h - (two ? 10 : 22) - top;
  const half = (W - 36) / 2, fits = (half - 92) / FIVE, s = Math.min(1.5, room / ROWS, two ? (fits > 0.9 ? fits : (half - 28) / FIVE) : 1.5);
  const tables = two ? [0, 1].map((i) => ({ x: 12 + i * (half + 12), y: table.y, w: half, h: table.h })) : [table];
  // Trial d: the button at the right end of the top row needs a little more felt than a small card leaves.
  const shift = two && trial === 'd' ? Math.max(0, Math.min(wordSize(scale) * 3.4 + 5 + 93 * s + 8 - (FIVE / 2) * s - 14, half - FIVE * s - 106)) : 0;
  const tight = !two && table.w / 2 - (FIVE / 2) * s < 116; // the row names need room beside the rail
  const labelled = !two || half - FIVE * s > 91;
  const boardX = two ? tables.map((t) => (labelled ? t.x + t.w - 14 - shift - (FIVE / 2) * s : t.x + t.w / 2)) : [table.x + table.w / 2 + (tight ? 14 : 0)];
  const side = Math.min(150, boardX[0]! - (FIVE / 2) * s - 92), middle = 40 + (bar.y - 50) * 0.5;
  const seat = { left: { x: 11, y: middle - 74, w: side, h: 132 }, top: { x: W / 2 - 151, y: 10, w: 302, h: 76 }, right: { x: W - 11 - side, y: middle - 74, w: side, h: 132 } };
  const chalk = { x: 20, y: 20, w: 184, h: 258 }, feet = Math.min(bar.y - 9, chalk.y + chalk.h + 150), alone = !two && !others;
  const shelf = alone && feet - PETS_H >= chalk.y + chalk.h + 12 ? { x: 17, y: feet - PETS_H, w: 190, h: PETS_H } : null;
  const setWidth = two ? Math.max(140, 112 / scale) : 124, clockW = 104, fillWidth = trial === 'a' || trial === 'c' || trial === 'e' ? Math.max(112, 104 / scale) : 0;
  const box = { x: bar.x + bar.w - setWidth - (fillWidth && fillWidth + 10) - 14 - clockW, y: bar.y + 1, w: clockW, h: barH - 2 };
  // Trial a: beside the hand, one above the other where the tray is high enough.
  const pile = tray.h * scale >= 44 * 2 + 20, sortW = pile ? Math.max(84, 80 / scale) : 2 * Math.max(84, 72 / scale) + 10, sortH = pile ? Math.min(tray.h - 16, 2 * touch + 14) : touch;
  const sorts = trial === 'a' ? { x: tray.x + 10, y: tray.y + (tray.h - sortH) / 2, w: sortW, h: sortH } : null;
  const left = sorts ? sorts.x + sorts.w + 10 : tray.x + 10, handW = tray.x + tray.w - 10 - left, need = PITCH_X * 12 * handScale + CW * handScale;
  return {
    kind: 'wide', tabs: null, oval: !two, tables, tray, bar, reset: null, fill: null, setWidth, fillWidth, sorts, status: null,
    boardScale: s, handScale, boardX, boardY: top + Math.max(0, room - ROWS * s) / 2 + (CH / 2) * s,
    hand: { x: Math.max(W / 2, left + Math.min(need, handW) / 2), y: tray.y + 6 + (CH / 2) * handScale, w: handW, pitch: PITCH_X * handScale, rowPitch: 62 * handScale, arc: 0, turn: 0, perRow: 13, middle: two ? 2 : 0 },
    panels: others === 1 ? [seat.top] : others === 2 ? [seat.left, seat.right] : others === 3 ? [seat.left, seat.top, seat.right] : [],
    clock: { x: box.x + box.w / 2, y: box.y + box.h / 2, box },
    labels: labelled ? { x: -(FIVE / 2) * s - 14, size: two || tight ? 17 : 24 } : null,
    you: two ? { x: 14, y: 8, w: W - guideW - 54, h: 34 } : others ? { x: 11, y: 11, w: 190, h: 60 } : chalk,
    lamp: alone ? table.x + table.w / 2 : null, shelf,
    guide: { x: W - 14 - guideW, y: Math.max(8, (50 - touch) / 2), w: guideW, h: Math.max(33, touch) },
  };
}

/** Middle of a spot. */
export function spotXY(l: Layout, board: number, spot: number): [x: number, y: number] {
  const row = rowOfSpot(spot), column = row === 0 ? spot : (spot - 3) % 5, last = row === 0 ? 2 : 4;
  return [l.boardX[board]! + (column - last / 2) * PITCH_X * l.boardScale, l.boardY + row * PITCH_Y * l.boardScale];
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

/** What two quick taps here are about. The hand has the tray, or on a phone everything under the bottom row. */
export function zoneAt(l: Layout, x: number, y: number): 'hand' | 'table' | null {
  if (l.tray) { if (inside(l.tray, x, y)) return 'hand'; }
  else if (inside(l.tables[0]!, x, y) && y > l.boardY + (PITCH_Y * 2 + CH / 2) * l.boardScale + 6) return 'hand';
  return l.tables.some((t) => inside(t, x, y)) ? 'table' : null;
}
