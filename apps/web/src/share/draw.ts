import type { Card } from 'poker-hands';
import { BITMAPS, eachRun, type BitmapName } from '../art/bitmaps.ts';
import { COL } from '../kit/feel.ts';
import { cardCell, loadSprites, sprite } from '../kit/sprites.ts';
import { Px } from '../rooms/pixels.ts';
import { room } from '../rooms/rooms.ts';
import { settings } from '../settings.ts';
import { text } from '../text/index.ts';
import type { Shared, SharedBoard, SharedRow } from './words.ts';

/** 4 by 5: the tallest that chats and feeds show whole, so the cards are as big as they can be. */
export const PICTURE = { w: 1080, h: 1350 };
/** A card of the sheet, in its own pixels. */
const CARD = { w: 42, h: 62 };
/** The only sizes at which every pixel of the letters is a whole number of the picture's. */
const SMALL = "56px 'Jersey 10'", HUGE = "168px 'Jersey 10'", BIG = "112px 'Jersey 10'", TITLE = "129px 'Jacquard 24'";
/** From the middle of a small line down to where its letters stand. */
const DOWN = 17;
const ADDRESS = 'scoop.ribeirolabs.games';
/** The gold band, as in the picture for shared links (apps/social/picture.ts). */
const GOLD = { light: '#ffe1a0', low: '#c98a1e' };

/** The picture as a PNG. Made on the device, about 50 KB. */
export async function makePicture(it: Shared): Promise<Blob> {
  await Promise.all([loadSprites(), ...[SMALL, TITLE].map((f) => document.fonts.load(f, `${it.points}${it.label}’−`))]);
  const c = drawPicture(it);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
  c.width = c.height = 0; // iPhones keep the memory of a canvas for long after nobody uses it
  if (!blob) throw new Error('No picture');
  return blob;
}

/** Needs the sprites and the fonts. */
export function drawPicture(it: Shared): HTMLCanvasElement {
  const p = new Px(PICTURE.w, PICTURE.h);
  p.g.imageSmoothingEnabled = false;
  p.r(0, 0, p.w, p.h, COL.night);
  band(p, it);
  if (it.boards.length === 1) oneBoard(p, it.boards[0]!);
  else it.boards.forEach((b, i) => smallBoard(p, b, 292 + i * 490));
  write(p, ADDRESS, PICTURE.w / 2, 1322, SMALL, COL.lilac, 'middle');
  return p.c;
}

const SIGNS = ['spadeSmall', 'heartSmall', 'clubSmall', 'diamondSmall'] as const;

function band(p: Px, { label, points }: Shared): void {
  const y = 20, h = 232;
  p.r(0, y - 4, p.w, 4, COL.dk).r(0, y, p.w, h, COL.gold).r(0, y, p.w, 12, GOLD.light).r(0, y + h - 12, p.w, 12, GOLD.light).r(0, y + h, p.w, 12, COL.dk);
  SIGNS.forEach((sign, i) => {
    const x = 56 + i * 52, top = y + 32;
    p.r(x + 4, top, 36, 64, '#cdb591').r(x, top + 4, 44, 56, COL.cream).r(x + 4, top, 36, 60, COL.cream);
    bitmap(p, sign, x + 8, top + 16, 4);
  });
  for (const [down, c] of [[6, GOLD.low], [0, COL.ink]] as const) {
    write(p, text.title, 48, y + 190 + down, TITLE, c);
    write(p, points, p.w - 56, y + 200 + down, HUGE, c, 'right');
  }
  write(p, label, p.w - 56, y + 70, SMALL, COL.ink, 'right');
}

/** One hand: cards at four times their size, with the words under each row. */
function oneBoard(p: Px, { rows, mark }: SharedBoard): void {
  const x = 44, y = 288, w = 992, h = 972, high = 312, step = 180;
  board(p, x, y, w, h);
  rows.forEach((row, r) => {
    const top = y + 22 + r * high, left = (p.w - (row.cards.length - 1) * step - CARD.w * 4) / 2;
    row.cards.forEach((card, i) => drawCard(p, card, left + i * step, top, 4, !!mark));
    words(p, row, top + CARD.h * 4 + 26);
  });
  deck(p, x + w - 212, y + 38);
}
/** On gold when it pays, as at the showdown. */
function words(p: Px, { hand, bonus }: SharedRow, y: number): void {
  if (!bonus) return void write(p, hand, p.w / 2, y + DOWN, SMALL, COL.cream, 'middle');
  const all = `${hand}  ${bonus}`, w = width(p, all, SMALL) + 48, x = Math.round((p.w - w) / 2);
  p.r(x, y - 26, w, 56, COL.dk).r(x, y - 30, w, 56, COL.lit);
  write(p, all, x + 24, y - 2 + DOWN, SMALL, COL.ink);
}
/** What was left of the cards, in the player's own back. */
function deck(p: Px, x: number, y: number): void {
  const back = sprite(`back-${settings().back}`), w = 19 * 6, h = 28 * 6;
  p.r(x + 6, y + 16, w + 36, h + 24, 'rgba(18,8,20,.42)');
  for (const by of [12, 6, 0]) {
    p.r(x + by + 6, y + by, w, h + 12, '#cdb591').r(x + by, y + by + 6, w + 12, h, by === 0 ? COL.cream : '#e4d3b0').r(x + by + 6, y + by, w, h + 6, by === 0 ? COL.cream : '#e4d3b0');
    if (!by) p.g.drawImage(back, x + 6, y + 6, w, h);
  }
}

/** One of two: cards at twice their size, with the words beside them. */
function smallBoard(p: Px, { rows, mark, points }: SharedBoard, y: number): void {
  const x = 44, w = 992, h = 452, high = 142, step = 94;
  board(p, x, y, w, h);
  rows.forEach((row, r) => {
    const top = y + 24 + r * high, left = x + 28 + ((5 - row.cards.length) * step) / 2, middle = top + CARD.h;
    row.cards.forEach((card, i) => drawCard(p, card, left + i * step, top, 2, !!mark));
    const at = x + 28 + step * 5 + 20;
    write(p, row.hand, at, middle + DOWN - (row.bonus ? 28 : 0), SMALL, COL.cream);
    if (row.bonus) write(p, row.bonus, at, middle + DOWN + 28, SMALL, COL.lit);
  });
  write(p, mark ?? points, x + w - 36, y + h / 2 + (mark ? DOWN : 34), mark ? SMALL : BIG, mark ? COL.coral : COL.lit, 'right');
}

/** The table of the place the player is in, with its rim. */
function board(p: Px, x: number, y: number, w: number, h: number): void {
  const at = room(), P = 4;
  p.r(x, y - 8, w, h + 24, at.rimLow).r(x, y - 8, w, h + 16, at.rim).r(x - 8, y, w + 16, h, at.rim);
  if (!at.scenery) return void p.r(x, y, w, h, '#591c35').r(x + 4, y + 4, w - 8, h - 8, '#a8505f').r(x + 8, y + 8, w - 16, h - 16, COL.felt);
  const top = new Px(w / P, h / P);
  at.scenery.surface(top, { w: top.w, h: top.h, tone: at.tone, kind: 'flat' });
  p.g.drawImage(top.c, x, y, w, h);
  p.r(x, y, w, P, at.rimLow).r(x, y, P, h, at.rimLow);
}

function drawCard(p: Px, card: Card | null, x: number, y: number, s: number, grey: boolean): void {
  const w = CARD.w * s, h = CARD.h * s, all = (c: string, dx = 0, dy = 0) => p.r(x + dx + 2 * s, y + dy, w - 4 * s, 2 * s, c).r(x + dx, y + dy + 2 * s, w, h - 4 * s, c).r(x + dx + 2 * s, y + dy + h - 2 * s, w - 4 * s, 2 * s, c);
  if (!card) return void all('rgba(18,8,20,.3)');
  all('rgba(18,8,20,.42)', 0, 2 * s);
  p.g.drawImage(sprite(settings().fourColours ? 'cards' : 'cards-two'), ...cardCell(card), x, y, w, h);
  if (grey) all('rgba(23,16,31,.5)');
}

function bitmap(p: Px, name: BitmapName, x: number, y: number, s: number): void {
  eachRun(BITMAPS[name], (i, j, n, c) => p.r(x + i * s, y + j * s, n * s, s, c));
}
function width(p: Px, words: string, font: string): number {
  p.g.font = font;
  return Math.ceil(p.g.measureText(words).width);
}
/** (x, y) is where the letters stand, on whole pixels, so their edges are sharp. */
function write(p: Px, words: string, x: number, y: number, font: string, colour: string, at: 'left' | 'middle' | 'right' = 'left'): void {
  const w = width(p, words, font);
  p.g.fillStyle = colour;
  p.g.textAlign = 'left';
  p.g.textBaseline = 'alphabetic';
  p.g.fillText(words, Math.round(at === 'left' ? x : at === 'middle' ? x - w / 2 : x - w), Math.round(y));
}
