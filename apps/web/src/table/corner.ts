import { BITMAPS, eachRun, type Bitmap } from '../art/bitmaps.ts';
import { still, type Stage } from '../kit/index.ts';
import { settings } from '../settings.ts';
import type { Rect } from './layout.ts';

/** What keeps you company alone: the lamp, and a shelf with the cat and a mug. Only the steam moves. */
const P = 2.8; // one drawn pixel, in stage units: 4 on the 1280 by 800 picture

const painted = new Map<Bitmap, HTMLCanvasElement>();
/** Painted once, one pixel per pixel, so the scaled copy has no seams. */
function picture(b: Bitmap): HTMLCanvasElement {
  let c = painted.get(b);
  if (!c) {
    c = document.createElement('canvas');
    c.width = b.rows[0]!.length;
    c.height = b.rows.length;
    const g = c.getContext('2d')!;
    eachRun(b, (x, y, n, colour) => { g.fillStyle = colour; g.fillRect(x, y, n, 1); });
    painted.set(b, c);
  }
  return c;
}
function put(stage: Stage, b: Bitmap, x: number, bottom: number): void {
  const c = picture(b);
  stage.g.imageSmoothingEnabled = false;
  stage.g.drawImage(c, x, bottom - c.height * P, c.width * P, c.height * P);
  stage.g.imageSmoothingEnabled = true;
}

export const LAMP_H = BITMAPS.lamp.rows.length * P;
export const PETS_H = 82; // the top of the steam to the bottom of the shelf's feet

/** `x` is the middle of the table. */
export const drawLamp = (stage: Stage, x: number): void => put(stage, BITMAPS.lamp, x - (BITMAPS.lamp.rows[0]!.length * P) / 2, LAMP_H);

export function drawShelf(stage: Stage, r: Rect): void {
  const y = r.y + r.h - 5 * P, mug = r.x + r.w - 50, plume = BITMAPS.steam.rows;
  stage.box(r.x, y, r.w, P * 2, '#8c4c24');
  stage.box(r.x, y + P * 2, r.w, P, '#4d2518');
  for (const x of [r.x + P * 6, r.x + r.w - P * 10]) stage.box(x, y + P * 3, P * 4, P * 2, '#4d2518');
  put(stage, BITMAPS.cat, r.x + P * 4, y);
  put(stage, BITMAPS.mug, mug, y);
  // The same climb as in the home scene: a pixel every half second.
  const climb = still || settings().lessMotion ? 0 : Math.floor(stage.T * 2) % plume.length, top = y - (BITMAPS.mug.rows.length + plume.length + 1) * P;
  eachRun({ ink: BITMAPS.steam.ink, rows: plume.map((_, i) => plume[(i + climb) % plume.length]!) }, (x, i, n, colour) => stage.box(mug + (2 + x) * P, top + i * P, n * P, P, colour));
}
