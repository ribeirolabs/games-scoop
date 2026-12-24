/** Pixel painting. Everything here is in art pixels: one is about 2.8 stage units, the size of the lamp's and the cat's pixels in the game. */
import { BITMAPS, eachRun } from '../../../apps/web/src/art/bitmaps.ts';

export const ART = 2.8;

/** Repeatable noise, so a room looks the same every time. */
export function dice(seed) {
  let s = seed * 7919 + 13;
  return () => { s = (s * 16807) % 2147483647; return (s & 0xffff) / 0x10000; };
}

export class Px {
  constructor(w, h) {
    this.w = Math.max(1, Math.round(w)); this.h = Math.max(1, Math.round(h));
    this.c = document.createElement('canvas');
    this.c.width = this.w; this.c.height = this.h;
    this.g = this.c.getContext('2d');
  }
  r(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
  hole(x, y, w, h) { this.g.clearRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
  disc(x, y, r, c) { rows(x, y, r, (a, b, n) => this.r(a, b, n, 1, c)); return this; }
  holeDisc(x, y, r) { rows(x, y, r, (a, b, n) => this.hole(a, b, n, 1)); return this; }
  /** Solid shape between two edges that slope: x runs from a0..b0 at the top to a1..b1 at the bottom. */
  slab(y0, y1, a0, b0, a1, b1, c, step = 1) {
    for (let y = y0; y < y1; y += step) {
      const t = (y - y0) / Math.max(1, y1 - y0), a = Math.round(a0 + (a1 - a0) * t), b = Math.round(b0 + (b1 - b0) * t);
      this.r(a, y, b - a, Math.min(step, y1 - y), c);
    }
    return this;
  }
  bands(x, y, w, h, colours) { colours.forEach((c, i) => { const a = Math.round((h * i) / colours.length), b = Math.round((h * (i + 1)) / colours.length); this.r(x, y + a, w, b - a, c); }); return this; }
  specks(x, y, w, h, n, c, seed, long = 1) { const d = dice(seed); for (let i = 0; i < n; i++) this.r(x + d() * w, y + d() * h, 1 + Math.floor(d() * long), 1, c); return this; }
  /** Rows of letters. '.' is empty. */
  art(rowsOf, ink, x, y, flip = false) {
    x = Math.round(x); y = Math.round(y);
    rowsOf.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const k = row[flip ? row.length - 1 - i : i]; if (k !== '.') this.r(x + i, y + j, 1, 1, ink[k]); } });
    return this;
  }
  bitmap(name, x, bottom, ink) {
    const b = BITMAPS[name], y = Math.round(bottom) - b.rows.length;
    eachRun(ink ? { ...b, ink: { ...b.ink, ...ink } } : b, (i, j, n, c) => this.r(Math.round(x) + i, y + j, n, 1, c));
    return this;
  }
}
export function rows(x, y, r, tell) {
  x = Math.round(x); y = Math.round(y);
  for (let j = -r; j <= r; j++) { const n = Math.floor(Math.sqrt((r + 0.35) ** 2 - j * j)); tell(x - n, y + j, n * 2 + 1); }
}
export const discOn = (g, x, y, r, c) => { g.fillStyle = c; rows(x, y, r, (a, b, n) => g.fillRect(a, b, n, 1)); };

// ---------- colour
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const luminance = (c) => { const [r, g, b] = (Array.isArray(c) ? c : rgb(c)).map((v) => lin(v / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function hsl(h, s, l) {
  const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
/** The colour with this hue and saturation that is exactly as light as `like`. This is what keeps every table equally easy to read. */
export function asLightAs(like, h, s) {
  const want = luminance(like);
  let low = 0, high = 1;
  for (let i = 0; i < 24; i++) { const mid = (low + high) / 2; if (luminance(hsl(h, s, mid)) < want) low = mid; else high = mid; }
  return [low, high].map((l) => hsl(h, s, l)).sort((a, b) => Math.abs(luminance(a) - want) - Math.abs(luminance(b) - want))[0];
}
/** Today's table, and the same lightness in another hue. */
export const TODAY = { base: '#64203a', lit: '#6d2540', spot: '#561a31', spotEdge: '#7d2c4a', spotOn: '#8a3654', label: '#f0d3d8' };
export const tones = (h, s) => ({
  base: asLightAs(TODAY.base, h, s), lit: asLightAs(TODAY.lit, h, s), spot: asLightAs(TODAY.spot, h, s),
  spotEdge: asLightAs(TODAY.spotEdge, h, s), spotOn: asLightAs(TODAY.spotOn, h, s), label: asLightAs(TODAY.label, h, 0.5),
});
