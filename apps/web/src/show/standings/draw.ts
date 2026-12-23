import type { Stage } from '../../kit/index.ts';

/** Words and numbers of someone who is away. Still easy to read. */
export const FADED = '#9a8aa8';

const font = (size: number, big = false) => `${size}px ${big ? "'Jacquard 24'" : "'Jersey 10'"}, monospace`;

export function widthOf(stage: Stage, t: string, size: number, big = false): number {
  stage.g.font = font(size, big);
  return stage.g.measureText(t).width;
}
/** The size at which `t` fits, for long names and large totals. */
export function fit(stage: Stage, t: string, max: number, size: number, big = false): number {
  const w = widthOf(stage, t, size, big);
  return w > max ? Math.max(10, Math.floor((size * max) / w)) : size;
}
/** `t`, cut short if it would have to be smaller than `least` to fit. */
export function clip(stage: Stage, t: string, max: number, least: number): string {
  if (widthOf(stage, t, least) <= max) return t;
  let cut = t;
  while (cut.length > 1 && widthOf(stage, `${cut}…`, least) > max) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}
/** Draws around (x, y) as if it were the origin, scaled by `z`. */
export function at(stage: Stage, x: number, y: number, z: number, draw: () => void): void {
  const g = stage.g;
  g.save();
  g.translate(x, y);
  g.scale(z, z);
  draw();
  g.restore();
}
