import { suitOf, type Card, type Suit } from 'poker-hands';
import { emptySpots, type Spots } from '@scoop/rules';
import type { SeatView } from '@scoop/protocol';
import { cardCell, CH, COL, CW, faceSprite, feel, sprite, type Stage } from '../kit/index.ts';
import { settings } from '../settings.ts';
import { signed, text } from '../text/index.ts';
import { spotXY, type Layout, type Rect } from './layout.ts';
import { clockText, fit, frame, greyFace } from './panel.ts';

/** A friend's cards in open face, for everyone to see: small ones with a big rank, because the pictures of real cards are too small to read here. */
export interface OpenSeat { view: SeatView; /** When each card came down, in stage time. */ came: Map<Card, number>; hop: number; v: number }

/** Between two small cards, and beside them. Tight where there are three friends on a phone. */
const gapOf = (w: number) => (w < 140 ? 2 : 3), sideOf = (w: number) => (w < 140 ? 4 : 7);
/** How high a small card may be for its width, and the least room its head takes. */
const HIGH = 1.6;
export const highest = (w: number): number => 38 + 14 + gapOf(w) * 2 + 3 * HIGH * Math.min(46, (w - sideOf(w) * 2 - gapOf(w) * 4) / 5);
/** Rank and suit side by side in a low card, one over the other in a high one. */
interface Grid { x: number; y: number; w: number; h: number; head: number; gap: number }
export function gridOf(r: Rect): Grid {
  const gap = gapOf(r.w), w = Math.min(46, (r.w - sideOf(r.w) * 2 - gap * 4) / 5), head = r.h > Math.min(176, highest(r.w) - 4) ? 38 : 23, h = Math.min(w * HIGH, (r.h - head - 8 - gap * 2) / 3);
  return { x: r.x + (r.w - w * 5 - gap * 4) / 2, y: r.y + head + (r.h - head - 8 - h * 3 - gap * 2) / 2, w, h, head, gap };
}
export function cellXY(g: Grid, spot: number): [x: number, y: number] {
  const row = spot < 3 ? 0 : spot < 8 ? 1 : 2, column = row === 0 ? spot + 1 : (spot - 3) % 5;
  return [g.x + column * (g.w + g.gap), g.y + row * (g.h + g.gap)];
}

const inks = new Map<string, string>();
/** The suit's own colour, read once from the cards themselves, so the two always match. */
function inkOf(suit: Suit): string {
  const sheet = settings().fourColours ? 'cards' : 'cards-two', key = `${sheet} ${suit}`;
  let ink = inks.get(key);
  if (!ink) {
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!, [x, y, w, h] = cardCell(`A${suit}`);
    g.drawImage(sprite(sheet), x + w * 0.5, y + h * 0.68, 1, 1, 0, 0, 1, 1);
    const [r, green, b] = g.getImageData(0, 0, 1, 1).data;
    inks.set(key, (ink = `rgb(${r},${green},${b})`));
  }
  return ink;
}
function miniCard(stage: Stage, card: Card, x: number, y: number, w: number, h: number): void {
  const tall = h > w * 1.12, suit = suitOf(card), rank = card[0] === 'T' ? '10' : card[0]!, [sx, sy, sw] = cardCell(`A${suit}`), pixel = sw / 42;
  stage.box(x, y + 2, w, h, 'rgba(18,8,20,.42)');
  stage.box(x, y, w, h, COL.cream);
  const size = tall ? Math.min(h * 0.86, w * 1.2) : Math.min(h * 1.1, w * 0.94), s = tall ? Math.min(h * 0.42, w * 0.7) : Math.min(h * 0.55, w * 0.44);
  const put = (a: number, b: number) => stage.g.drawImage(sprite(settings().fourColours ? 'cards' : 'cards-two'), sx + 10 * pixel, sy + 31 * pixel, 22 * pixel, 22 * pixel, a - s / 2, b - s / 2, s, s);
  if (tall) { stage.text(rank, x + w / 2, y + h * 0.31, size, inkOf(suit)); put(x + w / 2, y + h * 0.77); }
  else { stage.text(rank, x + w * 0.31, y + h * 0.53, size, inkOf(suit)); put(x + w * 0.77, y + h * 0.52); }
}

/** `turn`: they are the one everyone waits for. */
export function drawOpenSeat(stage: Stage, r: Rect, seat: OpenSeat, { turn, dealer, now }: { turn: boolean; dealer: boolean; now: number }): void {
  const { view } = seat, g = gridOf(r), gone = view.away || !view.connected, c = stage.g, left = view.heldUntil === null || view.away ? 0 : view.heldUntil - now;
  c.save();
  c.translate(0, seat.hop * 0.1);
  stage.box(r.x, r.y + r.h + 4, r.w + 4, 4, '#0c0812');
  frame(stage, r, gone ? '#1d1428' : COL.panel, turn && !gone ? COL.gold : COL.panelEdge, turn && !gone ? COL.dk : COL.panelEdge, 3);
  let x = r.x + 7;
  const y = r.y + g.head / 2 + 1, size = g.head > 30 ? 21 : 18, end = r.x + r.w - 7;
  if (g.head > 30) { c.drawImage(gone ? greyFace(view.face) : faceSprite(view.face), x, r.y + 5, 26, 30.3); x += 32; }
  const says = gone ? (left > 0 ? clockText(left / 1000) : text.arrange.away) : signed(view.total);
  stage.text(says, end, y, size, gone ? (view.away ? COL.lilac : COL.coral) : view.total < 0 ? COL.coral : COL.lit, { align: 'right' });
  let room = end - x - c.measureText(says).width - 6;
  if (dealer) room -= 18;
  fit(stage, view.name, x, y, size, room, gone ? COL.lilac : COL.cream);
  if (dealer) {
    const at = x + Math.min(room, c.measureText(view.name).width) + 11;
    stage.box(at - 7, y - 8, 14, 16, COL.cream);
    stage.text(text.open.dealer, at, y, 16, COL.ink);
  }
  const spots = view.board ?? emptySpots(), mini = Math.min(1, g.w / 30);
  spots.forEach((card, spot) => {
    const [a, b] = cellXY(g, spot);
    if (view.fantasy && spot < view.placed) { // how many, never which: from the top left, whatever they did
      stage.box(a, b, g.w, g.h, COL.cream);
      stage.box(a + 2, b + 2, g.w - 4, g.h - 4, '#c8405a');
      return;
    }
    const age = card ? stage.T - (seat.came.get(card) ?? -9) : 0;
    if (!card || age < 0) return stage.box(a, b, g.w, g.h, '#1c1428');
    const k = 1 + Math.exp(-age * 9) * Math.cos(age * 20) * 0.5 * (feel().shake ? 1 : 0.3) * mini;
    c.save();
    c.translate(a + g.w / 2, b + g.h / 2);
    c.scale(k, k);
    miniCard(stage, card, -g.w / 2, -g.h / 2, g.w, g.h);
    c.restore();
  });
  if (gone || view.gaveUp) { c.globalAlpha = 0.45; stage.box(r.x, r.y + g.head, r.w, r.h - g.head, '#1d1428'); c.globalAlpha = 1; }
  if (view.fantasy || view.gaveUp) {
    const at = r.x + r.w / 2, mid = r.y + g.head + (r.h - g.head) / 2, s = Math.min(22, r.w / 6);
    stage.box(at - s * 2.5, mid - s * 0.65, s * 5, s * 1.3, COL.night);
    stage.text(view.gaveUp ? text.showdown.foul : text.open.fantasyland, at, mid + 1, s, view.gaveUp ? COL.coral : COL.lit);
  }
  c.restore();
}

/** One friend's board, as large as your own. A touch anywhere puts it away. */
export function drawLook(stage: Stage, at: Layout, view: SeatView): void {
  const { W, H } = stage, k = Math.min(1.12, (W - 44) / 314, (H - 120) / 290), w = 314 * k + 24, h = 272 * k + 58, r = { x: (W - w) / 2, y: Math.max(20, (H - h) / 2 - 20), w, h };
  stage.cover(COL.night, 0.72);
  frame(stage, r, COL.panel, COL.gold, COL.dk, 4);
  stage.text(view.name, r.x + 14, r.y + 22, 26, COL.cream, { align: 'left' });
  stage.text(signed(view.total), r.x + w - 14, r.y + 22, 26, view.total < 0 ? COL.coral : COL.lit, { align: 'right' });
  const big: Layout = { ...at, boardScale: k, boardX: [W / 2], boardY: r.y + 44 + (CH / 2) * k };
  (view.board ?? emptySpots()).forEach((card, spot) => {
    const [x, y] = spotXY(big, 0, spot), cw = CW * k, ch = CH * k;
    if (card) stage.g.drawImage(sprite(settings().fourColours ? 'cards' : 'cards-two'), ...cardCell(card), x - cw / 2, y - ch / 2, cw, ch);
    else stage.box(x - cw / 2, y - ch / 2, cw, ch, '#1c1428');
  });
}

/** What came since the last look, one after another. */
export function newCards(seat: OpenSeat, board: Spots | undefined, T: number): number {
  const fresh = (board ?? []).filter((c): c is Card => c !== null && !seat.came.has(c));
  fresh.forEach((c, i) => seat.came.set(c, T + i * 0.09));
  return fresh.length;
}
