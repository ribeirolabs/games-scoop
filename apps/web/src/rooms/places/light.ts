import type { Tone } from '../colour.ts';
import type { Px } from '../pixels.ts';
import type { Surface } from '../types.ts';

/** The table's own colour, and where the light falls on it: `test` says which pixels. Steps of 2 keep the edge chunky. */
export function light(p: Px, tone: Tone, kind: Surface['kind'], w: number, h: number, test: (x: number, y: number) => boolean): void {
  p.r(0, 0, w, h, tone.base);
  if (kind === 'flat') return;
  for (let y = 0; y < h; y += 2) {
    let from = -1;
    for (let x = 0; x <= w; x += 2) {
      const on = x < w && test(x + 1, y + 1);
      if (on && from < 0) from = x;
      if (!on && from >= 0) { p.r(from, y, x - from, 2, tone.lit); from = -1; }
    }
  }
}
