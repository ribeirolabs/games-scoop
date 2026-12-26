import { COL, px, type Stage } from '../kit/index.ts';

/**
 * The run's points along the edge of the table, with the marks where a special card is won. Alone there is no clock, so
 * the edge is free for it.
 */
export interface Edge {
  /** Middle of the line, for a part of it from 0 to 1. */
  at(part: number): [x: number, y: number];
  paint(stage: Stage, part: number): void;
}
/** Straight along the top, from side to side. The last mark still fits before the end. */
export function straight(W: number, y: number): Edge {
  const long = W - 30;
  return {
    at: (part) => [px(long * part) + 15, y + 9.5],
    paint(s, part) {
      s.box(-40, y, W + 80, 15, COL.wood2);
      s.box(-40, y, W + 80, 3, COL.wood);
      const end = part >= 1 ? W + 40 : px(long * part) + (part > 0 ? 15 : 0);
      if (end <= 0) return;
      s.box(-40, y + 4, end + 40, 8, COL.gold);
      s.box(-40, y + 4, end + 40, 3, COL.lit);
    },
  };
}
/** Over the upper curve of an oval. `rim` holds the pixels of its edge, clockwise from the middle of the bottom, each `P` wide. */
export function curved(rim: readonly (readonly [number, number])[], P: number, from: number): Edge {
  const half = rim.slice(Math.round(rim.length / 4), Math.round((rim.length * 3) / 4)), first = Math.round(half.length * from), last = half.length - first;
  const line = (a: number, b: number) => { const p = new Path2D(); for (let i = a; i < b; i++) p.rect(half[i]![0], half[i]![1], P + 0.3, P + 0.3); return p; };
  const all = line(first, last);
  let filled = -1, gold = all;
  return {
    at(part) {
      const n = Math.round(first + (last - first) * part), near = half.slice(Math.max(0, n - 6), n + 6);
      return [near.reduce((sum, q) => sum + q[0], 0) / near.length + P / 2, near.reduce((sum, q) => sum + q[1], 0) / near.length + P / 2];
    },
    paint(s, part) {
      const n = Math.round(first + (last - first) * part);
      if (n !== filled) { gold = line(first, n); filled = n; }
      s.g.fillStyle = COL.wood2;
      s.g.fill(all);
      s.g.fillStyle = COL.gold;
      s.g.fill(gold);
    },
  };
}

const GEM = ['...#...', '..###..', '.##.##.', '..###..', '...#...'];
/** `pops` is how far each plate is out of shape: 1 when its mark was just passed. `k` is the size of a plate. */
export function drawMeter(s: Stage, edge: Edge, points: number, marks: readonly number[], pops: readonly number[], k: number): void {
  const last = marks.at(-1)!, next = marks.find((m) => m > points), g = s.g;
  edge.paint(s, Math.max(0, Math.min(1, points / last)));
  marks.forEach((mark, i) => {
    const [x, y] = edge.at(mark / last), won = mark <= points, z = k * (1 + 0.3 * (pops[i] ?? 0));
    g.save();
    g.translate(x, y);
    g.scale(z, z);
    s.box(-15, -11.5, 30, 23, won ? COL.dk : mark === next ? COL.gold : COL.wood);
    s.box(-12, -8.5, 24, 17, won ? COL.lit : COL.night);
    if (won) GEM.forEach((row, r) => [...row].forEach((c, n) => { if (c === '#') s.box(-7 + n * 2, -5 + r * 2, 2, 2, '#8a4f14'); }));
    else s.text(String(mark), 0, 1, mark > 99 ? 16 : 19, mark === next ? COL.lit : '#a798b4');
    g.restore();
  });
}
