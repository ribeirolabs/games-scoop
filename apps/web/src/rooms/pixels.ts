import { BITMAPS, eachRun } from '../art/bitmaps.ts';

/** Pixel painting. Everything here is in art pixels. One is about this many stage units, like the pixels of the lamp and the cat. */
export const ART = 2.8;
type Pen = CanvasRenderingContext2D;

/** Repeatable noise, so a room looks the same every time. */
export function dice(seed: number): () => number {
  let s = seed * 7919 + 13;
  return () => { s = (s * 16807) % 2147483647; return (s & 0xffff) / 0x10000; };
}

export class Px {
  readonly w: number;
  readonly h: number;
  readonly c: HTMLCanvasElement;
  readonly g: Pen;
  constructor(w: number, h: number) {
    this.w = Math.max(1, Math.round(w));
    this.h = Math.max(1, Math.round(h));
    this.c = document.createElement('canvas');
    this.c.width = this.w;
    this.c.height = this.h;
    this.g = this.c.getContext('2d')!;
  }
  r(x: number, y: number, w: number, h: number, c: string): this { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
  hole(x: number, y: number, w: number, h: number): this { this.g.clearRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
  disc(x: number, y: number, r: number, c: string): this { discRows(x, y, r, (a, b, n) => this.r(a, b, n, 1, c)); return this; }
  holeDisc(x: number, y: number, r: number): this { discRows(x, y, r, (a, b, n) => this.hole(a, b, n, 1)); return this; }
  bands(x: number, y: number, w: number, h: number, colours: readonly string[]): this {
    colours.forEach((c, i) => { const a = Math.round((h * i) / colours.length), b = Math.round((h * (i + 1)) / colours.length); this.r(x, y + a, w, b - a, c); });
    return this;
  }
  specks(x: number, y: number, w: number, h: number, n: number, c: string, seed: number, long = 1): this {
    const d = dice(seed);
    for (let i = 0; i < n; i++) this.r(x + d() * w, y + d() * h, 1 + Math.floor(d() * long), 1, c);
    return this;
  }
  /** One of the game's own small pictures, standing on `bottom`. `ink` replaces some of its colours. */
  bitmap(name: 'cat' | 'lamp' | 'mug', x: number, bottom: number, ink: Record<string, string> = {}): this {
    const b = BITMAPS[name], y = Math.round(bottom) - b.rows.length;
    eachRun({ rows: b.rows, ink: { ...b.ink, ...ink } }, (i, j, n, c) => this.r(Math.round(x) + i, y + j, n, 1, c));
    return this;
  }
}
function discRows(x: number, y: number, r: number, tell: (x: number, y: number, w: number) => void): void {
  x = Math.round(x);
  y = Math.round(y);
  for (let j = -r; j <= r; j++) { const n = Math.floor(Math.sqrt((r + 0.35) ** 2 - j * j)); tell(x - n, y + j, n * 2 + 1); }
}
export const disc = (g: Pen, x: number, y: number, r: number, c: string): void => { g.fillStyle = c; discRows(x, y, r, (a, b, n) => g.fillRect(a, b, n, 1)); };

/** Painted the first time it is asked for. */
export function strip(w: number, h: number, make: (p: Px, d: () => number) => void): () => HTMLCanvasElement {
  let c: HTMLCanvasElement | null = null;
  return () => {
    if (!c) { const p = new Px(w, h); make(p, dice(w)); c = p.c; }
    return c;
  };
}
/** A strip that goes round and round. */
export function roll(g: Pen, c: HTMLCanvasElement, by: number, y: number, across: number): void {
  for (let x = -(Math.floor(by) % c.width); x < across; x += c.width) g.drawImage(c, x, y);
}
/** What surfaces are drawn with: too faint to get in the way of a word. */
export const FAINT = 'rgba(0,0,0,.05)', SOFT = 'rgba(255,255,255,.012)';
export const oval = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number): boolean => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
export function cat(p: Px, x: number, bottom: number): void {
  p.r(x + 1, bottom, 31, 1, 'rgba(8,4,12,.5)').bitmap('cat', x, bottom);
}
