import { COL, type Stage } from '../kit/index.ts';
import type { Rect } from './layout.ts';

export const P = 5; // one pixel of the table, in stage units
/** The computer's table. The still part is painted once; the rim burns, so its pixels are kept in burning order. */
export interface Oval { picture: HTMLCanvasElement; x: number; y: number; rim: [x: number, y: number][] }

export function makeOval(r: Rect): Oval {
  const w = Math.round(r.w / P), h = Math.round(r.h / P), rx = w * 0.19, ry = h / 2;
  // How deep inside the edge a pixel is, roughly in pixels. Below zero is outside.
  const depth = (x: number, y: number) => {
    const dx = Math.max(0, rx - x - 0.5, x + 0.5 - (w - rx)), dy = Math.abs(y + 0.5 - ry);
    if (!dx) return ry - dy;
    const k = Math.hypot(dx / rx, dy / ry);
    return (1 - k) * (rx * (dx / rx) + ry * (dy / ry)) / Math.max(0.001, dx / rx + dy / ry);
  };
  const picture = document.createElement('canvas'), g = picture.getContext('2d')!, rim: [number, number, number][] = [];
  picture.width = w;
  picture.height = h + 4;
  const dot = (x: number, y: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  for (const [down, c] of [[4, '#0c0812'], [2, COL.wood2]] as const) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (depth(x, y) > 0) dot(x, y + down, c);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = depth(x, y);
    if (d <= 0) continue;
    dot(x, y, d < 3.4 ? COL.wood : d < 4.4 ? '#3a1220' : d < 6 ? '#591c35' : d < 7 ? '#a8505f' : COL.felt);
    if (d > 0.9 && d < 2.6) {
      // Along the edge from the bottom middle, clockwise, by angle on a squared-off table.
      const a = Math.atan2((x + 0.5 - w / 2) / w, (y + 0.5 - ry) / h);
      rim.push([x, y, (a <= 0 ? -a : 2 * Math.PI - a)]);
    }
  }
  rim.sort((a, b) => a[2] - b[2]);
  return { picture, x: r.x, y: r.y, rim: rim.map(([x, y]) => [r.x + x * P, r.y + y * P]) };
}

/** Returns where the flame is. */
export function drawOval(stage: Stage, o: Oval, part: number, hot: boolean): [x: number, y: number] {
  const g = stage.g;
  g.imageSmoothingEnabled = false;
  g.drawImage(o.picture, o.x, o.y, o.picture.width * P, o.picture.height * P);
  g.imageSmoothingEnabled = true;
  const n = Math.round(o.rim.length * part);
  g.beginPath();
  for (let i = 0; i < n; i++) g.rect(...o.rim[i]!, P + 0.3, P + 0.3);
  g.fillStyle = hot ? COL.coral : COL.gold;
  g.fill();
  const at = o.rim[Math.max(0, Math.min(o.rim.length - 1, n - 1))]!;
  return [at[0] + P / 2, at[1] + P / 2];
}
