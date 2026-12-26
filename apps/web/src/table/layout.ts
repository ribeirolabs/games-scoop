import { rowOfSpot } from '@scoop/rules';
import { CH, CW } from '../kit/card.ts';
import { PETS_H } from './corner.ts';
import { highest } from './openBoards.ts';

/**
 * Where everything goes, in stage units (see Stage: 390 by 560 and up). Pure, so it can be checked at any size.
 * `scale` is how many screen pixels one unit is. Buttons need it to stay big enough to touch.
 */
export interface Rect { x: number; y: number; w: number; h: number }
export interface LayoutInput { W: number; H: number; scale: number; boards: 1 | 2; /** Dealt, for all boards together. */ cards: number; others: number; waiting: boolean; clock: boolean; /** Open face, a few cards at a time: "Take back" for Reset, which is longer. */ turns?: boolean; /** Open face with friends: their boards stay in sight, large enough to read. */ showing?: boolean; /** Where the line and the main button begin, in screen pixels from the left edge. Left of it is room for special cards. Without it there are none. */ barFrom?: number | undefined }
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
  /** Middle of the clock, and its letters: also the bigger ones of the last ten seconds. `box` is its frame, when it has one. null without a clock: its room goes to what is beside it. */
  clock: { x: number; y: number; box: Rect | null; size: number; hot: number } | null;
  /** Right edge of the row names, from the middle of the board. */
  labels: { x: number; size: number } | null;
  /** Upright, in a place other than the back room: the middle of the small thing on the table. null where there is no room for it. */
  thing: { x: number; y: number } | null;
  /** Alone on a computer: the lamp's middle, and the cat's shelf, steam included. */
  lamp: number | null;
  shelf: Rect | null;
  /** Drawn in HTML. `you`: how it goes. Upright it lies on the table, left of the top row, three lines, the small ones in letters of at most `letters`. */
  you: Rect;
  letters: number;
  /** The menu: what can be touched, and the smaller key drawn in it. Upright it lies on the table too, right of the top row. */
  guide: Rect;
  menuKey: Rect;
  /** Between the table and the hand: how the hand is sorted. */
  sorts: Record<'suit' | 'rank', Rect>;
  /** Open face: giving up. Far from the main button, because a slip would cost the hand. */
  giveUp: Rect | null;
  /** The row of the buttons. In `wide` the sort keys are in it. */
  bar: Rect;
  /** The one button: "Fill the rest", then "Set hand". Upright it is the whole bar. */
  main: Rect;
  /** In the bar: only on a computer, or a tablet on its side. */
  reset: Rect | null;
  /** Everywhere else: under the menu, always. What can be touched, and the key drawn in it. null while you wait. */
  back: Rect | null;
  backKey: Rect | null;
  /** The line of text. `waiting`: with only Edit hand left it has more room. */
  status: Rect;
  waiting: Rect;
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
/** The sort keys, in screen pixels. */
export const SORT = { suit: 60, rank: 66, h: 44, gap: 8, giveUp: 84 };
/** The three lines beside the top row, in sizes of the small letters: the points, all three together, and one letter across, with some to spare. */
export const CORNER = { big: 46 / 18, high: 80 / 18, letter: 0.36 };
/** The small letters there: smaller for a long line, so that nothing touches the first card. */
export const cornerSize = (l: Layout, longest: number): number => Math.min(l.letters, l.you.w / (longest * CORNER.letter));
/** The points beside them, for so many digits and signs. */
export const pointsSize = (l: Layout, size: number, signs: number): number => Math.min(size * CORNER.big, l.you.w / (signs * 0.46));
/** How much room the small thing on the table takes, both ways. */
const THING = 86;
/** How high the digits of the clock are, in letter sizes. */
const DIGIT = 0.72;
/** Menu and Reset under each other, in screen pixels: the key as drawn, what can be touched around it, and what lies between two of those. */
const KEYS = { size: 34, /** In stage units, so larger on a tablet. */ least: 26, touch: 44, side: 5, below: 2, gap: 4 };
/** Both together, from the top of the upper key to where the lower one can no longer be touched. `right` is where the keys end. */
function keysAt(right: number, y: number, scale: number): { menuKey: Rect; guide: Rect; backKey: Rect; back: Rect } {
  const size = Math.max(KEYS.size / scale, KEYS.least), touch = Math.max(KEYS.touch / scale, size + (KEYS.side * 2) / scale), x = right - size, under = y + size + KEYS.below / scale, next = under + KEYS.gap / scale;
  const area = (top: number): Rect => ({ x: right - size / 2 - touch / 2, y: top, w: touch, h: touch }), key = (top: number): Rect => ({ x, y: top, w: size, h: size });
  return { menuKey: key(y), guide: area(under - touch), back: area(next), backKey: key(next + (touch - size) / 2) };
}
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

export function layoutTable(input: LayoutInput): Layout {
  return input.W >= WIDE_FROM ? wide(input) : tall(input);
}

/** Friends' boards on a phone: this much of the room, in stage units at least and at most. With the 14 cards of Fantasyland there is less, and a touch shows one large. */
const SHOWN = { of: 0.31, least: 112, most: 224 };

function tall({ W, H, scale, boards, cards, others, waiting, clock, turns = false, showing = false, barFrom }: LayoutInput): Layout {
  const touch = 44 / scale, two = boards === 2, away = waiting && others > 0 && !showing;
  // No header: the table begins at the top, or under friends or the tabs. 4 is for their edge.
  const head = 4, foot = 68 / scale, line = Math.max(20, 18 / scale), bottom = H - foot - line;
  const from = barFrom === undefined ? 12 : barFrom / scale;
  const bar = { x: from, y: H - foot + 8 / scale, w: W - 12 - from, h: 48 / scale };
  const status = { x: from, y: bottom + 4, w: W - 12 - from, h: line }; // clear of the table's edge
  let top = 0;
  let tabs: Rect[] | null = null, panels: Rect[] = [];
  if (two) {
    const w = (W - 32) / 2;
    tabs = [0, 1].map((i) => ({ x: 12 + i * (w + 8), y: head, w, h: touch }));
    top = head + touch + 6;
  } else if (away) {
    const h = clamp((bottom - head - 224) / others - 10, 62, 124), w = Math.min(W - 28, 420);
    panels = Array.from({ length: others }, (_, i) => ({ x: (W - w) / 2, y: head + i * (h + 10), w, h }));
    top = head + others * (h + 10) + 2;
  } else if (others && showing) {
    const most = (w: number) => Math.min(SHOWN.most, highest(w)), gap = others > 2 ? 7 : 10, w = Math.min(250, (W - 16 - (others - 1) * gap) / others);
    const left = (W - others * w - (others - 1) * gap) / 2, h = Math.min(most(w), Math.max((bottom - head) * (cards > 5 ? 0.24 : SHOWN.of), cards > 5 ? 92 : SHOWN.least));
    panels = Array.from({ length: others }, (_, i) => ({ x: left + i * (w + gap), y: head, w, h }));
    top = head + h + 10;
  } else if (others) {
    const h = clamp(62 + (H - 664) * 0.18, 60, 96), w = Math.min(190, (W - 24 - (others - 1) * 10) / others);
    const left = (W - others * w - (others - 1) * 10) / 2;
    panels = Array.from({ length: others }, (_, i) => ({ x: left + i * (w + 10), y: head, w, h }));
    top = head + h + 10;
  }

  // The board and the hand share what is left. First the hand's rows move closer, then all cards shrink.
  // Never so close that a card hides the suit of the one behind it. More cards overlap more in the same two rows. With 34 a fourth row is easier to touch than twelve in one.
  const upper = top + RIM + 4, widest = Math.min(1.25, (W - 24) / FIVE);
  // Open face has five at most, which lie side by side.
  const rows = !two ? (cards > 5 ? 2 : 1) : cards > 30 ? 4 : 3, perRow = Math.ceil(cards / rows), hs = two ? 0.7 : 1, least = two ? 58 : 54, most = two ? 84 : 82, ends = (perRow - 1) / 2, flat = two || rows === 1, arc = flat ? 0 : 14.4 / ends ** 2, sag = flat ? 0 : 15, air = (SORT.h + 2) / scale + 18; // the sort keys
  const handSize = (pitch: number) => (CH + pitch * (rows - 1) + sag) * hs;
  // Clear of the marks on the edge. Beside the top row there is room for both keys, or all the way down where the rows of five are narrow.
  const keyTop = top + 23, keysEnd = (y: number) => { const { back } = keysAt(W - 12, y, scale); return { x: back.x, y: back.y + back.h + 2 / scale }; };
  // On a short phone the rows begin a little lower for them, and all cards are a touch smaller.
  let start = upper, room = 0, s = 1;
  for (let i = 0; i < 40; i++, start += 0.5) {
    room = bottom - start - 6;
    s = away ? Math.min(1, room / ROWS) : Math.min(widest, (room - air) / (ROWS + handSize(least)));
    const end = keysEnd(keyTop);
    if (away || W / 2 + (FIVE / 2) * s <= end.x || start + PITCH_Y * s >= end.y) break;
  }
  const rowPitch = away ? least : clamp(((room - air) / s - ROWS - (CH + sag) * hs) / hs / Math.max(1, rows - 1), least, most);
  const spare = Math.max(0, room - (ROWS + handSize(rowPitch)) * s - air);
  const gap = away ? 0 : Math.min(18, spare * 0.15), boardY = start + gap + (away ? Math.max(0, room - ROWS * s) / 2 : 0) + (CH / 2) * s;
  const under = boardY + (ROWS - CH / 2) * s, handY = under + air + (bottom - under - air - 4 - handSize(rowPitch) * s) * 0.5 + (CH / 2) * hs * s;
  const cardW = CW * hs * s;
  // Where the two lines are close, less: a lifted card must leave the rank behind it in sight.
  const lift = clamp(rowPitch - 46, 9, 14);
  // Beside the top row. The rows of five are wider: on most phones they end what stands above them.
  const beside = W / 2 - (PITCH_X + CW / 2) * s, five = W / 2 - (FIVE / 2) * s, second = boardY + (PITCH_Y - CH / 2) * s - 3;
  const below = (y: number, x: number) => (five < x ? second - y : Infinity);
  const usual = clamp(18 * scale, 18, 26) / scale, needs = 12 + 11 * CORNER.letter * usual + 4;
  const cornerY = upper + Math.min(8, gap), letters = Math.min(usual, below(cornerY, needs) / CORNER.high), cornerW = five < needs ? beside - 17 : Math.min(beside - 17, five - 16);
  // As far down as it looks best, as long as the lower one stays clear of the middle row.
  const free = W / 2 + (FIVE / 2) * s <= keysEnd(0).x ? Infinity : boardY + (PITCH_Y - CH / 2) * s - keysEnd(0).y;
  const { menuKey, guide, back, backKey } = keysAt(W - 12, Math.max(keyTop, Math.min(upper + Math.min(12, gap), free)), scale);
  const keyY = handY - (CH / 2) * hs * s - lift * hs * s - (SORT.h + 2) / scale;
  // The row of the sort keys, at its other end.
  const giveUp = turns ? { x: W - 12 - SORT.giveUp / scale, y: keyY, w: SORT.giveUp / scale, h: SORT.h / scale } : null, sorted = 12 + (SORT.suit + SORT.gap + SORT.rank) / scale;
  // The clock is in that row too: at its end, or before Give up. While you wait there is no such row, and it is under the menu.
  const big = 38, clockW = big * 1.5, menuEnd = menuKey.y + menuKey.h + 5, clockRoom = Math.min(60, below(menuEnd, 12 + clockW));
  const clockAt = !clock ? null : away ? { x: W - 12 - clockW / 2, y: menuEnd + Math.min(clockRoom, big) / 2, box: null, size: Math.min(big, clockRoom / DIGIT), hot: Math.min(54, clockRoom / DIGIT) }
    : { x: giveUp ? (sorted + giveUp.x) / 2 : W - 12 - clockW / 2, y: keyY + SORT.h / scale / 2, box: null, size: big, hot: 54 };
  const thingEnd = giveUp?.x ?? (clockAt ? clockAt.x - clockW / 2 : null), thingX = thingEnd === null ? W - 12 - THING / 2 : (sorted + thingEnd) / 2;
  return {
    kind: 'tall', tabs, oval: false, tray: null, panels, status, waiting: status, bar, main: bar, reset: null, letters,
    tables: [{ x: 0, y: top, w: W, h: bottom - top }],
    boardScale: s, handScale: hs * s,
    boardX: two ? [W / 2, W / 2] : [W / 2], boardY,
    // The feel test's hand: 53 apart, never wider than 320 plus a card.
    hand: { x: W / 2, y: handY, w: Math.min(W - 16, 340 * widest + cardW), pitch: (rows === 1 ? PITCH_X : 53) * (two ? 0.8 : 1) * s, rowPitch: rowPitch * hs * s, arc: arc * s, turn: flat ? 0 : 0.066 / ends, perRow, middle: 0, lift },
    clock: clockAt,
    // "Top" would be where the points are.
    labels: null,
    you: { x: 12, y: cornerY, w: cornerW, h: letters * CORNER.high },
    guide, menuKey, back: away ? null : back, backKey: away ? null : backKey,
    sorts: { suit: { x: 12, y: keyY, w: SORT.suit / scale, h: SORT.h / scale }, rank: { x: 12 + (SORT.suit + SORT.gap) / scale, y: keyY, w: SORT.rank / scale, h: SORT.h / scale } },
    giveUp,
    // Between the rows and the hand, right of the sort keys. The points and the menu have the places beside the top row.
    thing: !away && handY - (CH / 2) * hs * s - under > THING && !(giveUp && clockAt) && (thingEnd === null || thingEnd - thingX > THING / 2) ? { x: thingX, y: (under + handY - (CH / 2) * hs * s) / 2 } : null,
    lamp: null, shelf: null,
  };
}

function wide({ W, H, scale, boards, cards, others, clock, turns = false, showing = false, barFrom }: LayoutInput): Layout {
  const menu = Math.max(46 / scale, 34), menuY = 10;
  const desk = H * scale >= DESK_FROM; // there the rows have no names
  // Without Reset in the bar it is under the menu, and those two have the right edge to themselves: the table and the friends end before them.
  const menuAt: Rect = { x: W - 14 - menu, y: menuY, w: menu, h: menu }, keys = desk ? null : keysAt(W - 14, 10 / scale, scale), end = keys ? keys.guide.x + 6 : W;
  const touch = 44 / scale, two = boards === 2, barH = Math.max(34, touch), grow = clamp(H / 560, 1, 1.25);
  const handScale = two ? 0.76 * grow : grow, trayH = (two ? CH + 72 : CH + 12) * handScale;
  // Special cards stand in the corner under the board with the score.
  const left = barFrom === undefined ? 20 : 214, tray = { x: left, y: H - 8 - trayH, w: W - left - 20, h: trayH }, bar = { x: left, y: tray.y - 8 - barH, w: W - left - 20, h: barH };
  const board = two || !others ? 210 : 0; // the solo chalkboard
  const under = Math.max(52, menuY + menu + 10);
  const table = two ? { x: 0, y: under, w: end, h: bar.y - 12 - under } : { x: 56, y: 40, w: end - 112, h: bar.y - 10 - 40 };
  // Friends' boards take the sides, so your own goes between them and has the whole height.
  const seats = showing && others > 0, roomy = clamp((W - FIVE * 1.13 - 150) / 2 - 20, 150, 300);
  if (seats) { table.x = roomy + 30; table.w = end - table.x * 2; }
  if (!two && board) { table.x = board + 14; table.w = end - table.x - 16; }
  const top = two ? table.y + 18 : others && !seats ? 94 : table.y + 34, room = table.y + table.h - (two ? 10 : 22) - top;
  const half = (end - 36) / 2, fits = (half - 92) / FIVE, s = Math.min(seats ? Math.min(1.5, (table.w - 60) / FIVE) : 1.5, room / ROWS, two ? (!desk && fits > 0.9 ? fits : (half - 28) / FIVE) : 1.5);
  const tables = two ? [0, 1].map((i) => ({ x: 12 + i * (half + 12), y: table.y, w: half, h: table.h })) : [table];
  const tight = !desk && !two && table.w / 2 - (FIVE / 2) * s < 116; // the row names need room beside the rail
  const labelled = !desk && !seats && (!two || half - FIVE * s > 91);
  const boardX = two ? tables.map((t) => (labelled ? t.x + t.w - 14 - (FIVE / 2) * s : t.x + t.w / 2)) : [table.x + table.w / 2 + (tight ? 14 : 0)];
  const side = Math.min(150, boardX[0]! - (FIVE / 2) * s - (desk ? 36 : 92)), middle = 40 + (bar.y - 50) * 0.5;
  const seat = { left: { x: 11, y: middle - 74, w: side, h: 132 }, top: { x: end / 2 - 151, y: 10, w: 302, h: 76 }, right: { x: end - 11 - side, y: middle - 74, w: side, h: 132 } };
  const sides = (n: number, right: boolean): Rect[] => {
    const from = right && desk ? menuY + menu + 14 : 82, free = bar.y - 16 - from, h = Math.min(230, highest(roomy), (free - 12 * (n - 1)) / n);
    return Array.from({ length: n }, (_, i) => ({ x: right ? end - 14 - roomy : 14, y: from + (free - h * n - 12 * (n - 1)) / 2 + i * (h + 12), w: roomy, h }));
  };
  const chalk = { x: 20, y: 20, w: 184, h: 258 }, feet = Math.min(bar.y - 9, chalk.y + chalk.h + 150), alone = !two && !others;
  const shelf = alone && feet - PETS_H >= chalk.y + chalk.h + 12 ? { x: 17, y: feet - PETS_H, w: 190, h: PETS_H } : null;
  // The bar: sort keys, the line, the clock, Reset, the button. The layout gives each its place, so nothing moves when words change.
  const cell = (x: number, w: number): Rect => ({ x, y: bar.y, w, h: barH }), beside = 14 / scale, long = two || turns;
  const suit = cell(bar.x, SORT.suit / scale), rank = cell(suit.x + suit.w + SORT.gap / scale, SORT.rank / scale);
  const mainW = Math.max(147, 170 / scale), main = cell(bar.x + bar.w - mainW, mainW);
  const resetW = Math.max(long ? 80 : 60, (long ? 112 : 86) / scale), reset = desk ? cell(main.x - beside - resetW, resetW) : null;
  const clockW = 104, box = { x: (reset ?? main).x - beside - clockW, y: bar.y + 1, w: clockW, h: barH - 2 }, lineEnd = (clock ? box : reset ?? main).x - beside;
  const status = cell(rank.x + rank.w + beside, lineEnd - rank.x - rank.w - beside), waiting = cell(bar.x, (clock ? box : main).x - beside - bar.x);
  return {
    kind: 'wide', tabs: null, oval: !two, tables, tray, bar, main, reset, status, waiting, sorts: { suit, rank }, letters: 18,
    boardScale: s, handScale, boardX, boardY: top + Math.max(0, room - ROWS * s) / 2 + (CH / 2) * s,
    hand: { x: tray.x + tray.w / 2, y: tray.y + (two ? 7 : 10) + (CH / 2) * handScale, w: tray.w - 20, pitch: PITCH_X * handScale, rowPitch: 62 * handScale, arc: 0, turn: 0, perRow: Math.ceil(cards / boards), middle: two ? 2 : 0, lift: 7 /* the buttons are right above */ },
    panels: seats ? [...sides(1, false), ...(others > 1 ? sides(others - 1, true) : [])] : others === 1 ? [seat.top] : others === 2 ? [seat.left, seat.right] : others === 3 ? [seat.left, seat.top, seat.right] : [],
    clock: clock ? { x: box.x + box.w / 2, y: box.y + box.h / 2, box, size: 36, hot: 36 } : null,
    labels: labelled ? { x: -(FIVE / 2) * s - 14, size: two || tight ? 17 : 24 } : null,
    you: two ? { x: 14, y: 8, w: W - menu - 54, h: 34 } : others ? { x: 11, y: 11, w: 190, h: 60 } : chalk,
    thing: null, lamp: alone ? table.x + table.w / 2 : null, shelf,
    guide: keys?.guide ?? menuAt, menuKey: keys?.menuKey ?? menuAt, back: keys?.back ?? null, backKey: keys?.backKey ?? null,
    // In the tray, left of the few cards a turn has. The main button is at the other end.
    giveUp: turns ? { x: tray.x + 14, y: tray.y + (tray.h - SORT.h / scale) / 2, w: SORT.giveUp / scale, h: SORT.h / scale } : null,
  };
}

/**
 * Lost and found: the cards left out, beside the sort keys. Where there is no room for that, on a short phone and on a
 * computer, they take the place of the hand while you choose. `words` is where the line above or beside them goes.
 */
export function leftOutXY(l: Layout, count: number): { cards: [x: number, y: number][]; scale: number; instead: boolean; words: { x: number; y: number; align: 'center' | 'right' } } {
  const { hand, handScale, sorts } = l, top = hand.y - (CH / 2) * handScale - 8, under = l.boardY + (PITCH_Y * 2 + CH / 2 + 6) * l.boardScale, line = 26;
  // A little smaller is fine. Much smaller is not, and four would hide each other's suits.
  const fits = Math.min(handScale, (top - under - line) / CH), instead = l.kind === 'wide' || count > 3 || fits < handScale * 0.86, k = instead ? handScale : fits, high = CH * k;
  const row = (x: number, y: number, room: number, scale: number): [number, number][] => { const pitch = Math.min(CW * scale + 8, (room - CW * scale) / Math.max(1, count - 1)); return Array.from({ length: count }, (_, i) => [x + (i - (count - 1) / 2) * pitch, y]); };
  if (l.kind === 'wide') {
    const cards = row(hand.x, hand.y, 300 * k, k);
    return { cards, scale: k, instead: true, words: { x: (cards[0]?.[0] ?? hand.x) - (CW / 2) * k - 24, y: hand.y, align: 'right' } };
  }
  const from = sorts.rank.x + sorts.rank.w + 12, to = l.tables[0]!.x + l.tables[0]!.w - 12, middle = (from + to) / 2, y = instead ? hand.y : top - high / 2;
  return { cards: row(instead ? hand.x : middle, y, instead ? hand.w : to - from, k), scale: k, instead, words: { x: middle, y: y - high / 2 - 14, align: 'center' } };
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

/** What a finger here is about. The hand has the tray, or on a phone everything under the bottom row. */
export function zoneAt(l: Layout, x: number, y: number): 'hand' | 'table' | null {
  if (l.tray) { if (inside(l.tray, x, y)) return 'hand'; }
  else if (inside(l.tables[0]!, x, y) && y > l.boardY + (PITCH_Y * 2 + CH / 2) * l.boardScale + 6) return 'hand';
  return l.tables.some((t) => inside(t, x, y)) ? 'table' : null;
}
