/**
 * The game's tune, made here so it is nobody else's: a plucked bass, brushes, a soft drum and a few chords, 120 to the minute,
 * in the key of the game's own sounds. The promo (apps/social/beat.ts) plays it too. Only numbers in here, no audio and no page.
 */
export const BEAT = 0.5;
const note = (n: number) => 65.41 * 2 ** (n / 12); // 0 is a low C
/** Four bars of four, one note a beat. */
export const LINE = [0, 3, 5, 6, 7, 10, 7, 3, 5, 8, 12, 8, 7, 5, 3, 2];
/** Walks down through other chords, and back to the start. */
export const DOWN = [8, 12, 10, 8, 7, 10, 14, 10, 5, 8, 7, 5, 7, 5, 3, 2];
/** The line, but the second half climbs. */
export const UP = [0, 3, 5, 6, 7, 6, 5, 3, 5, 8, 12, 15, 14, 12, 10, 7];
/** One chord for each bar. */
export const HOME = [[3, 7, 10], [3, 7, 10], [5, 8, 12], [5, 8, 12]];
export const AWAY = [[0, 3, 7], [2, 5, 10], [3, 8, 12], [2, 5, 10]];
/** Off the beat, but late: two thirds of the way. */
const LATE = BEAT * 0.66;

export type Band = ReturnType<typeof band>;
/** The players. They add to `out`. In a `round`, what rings past the end goes on at the start, so it can go around for ever. */
export function band(out: Float32Array, rate: number, round = false) {
  let seed = 11;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823 - 1;
  const add = (at: number, length: number, sound: (t: number) => number) => {
    const start = Math.round(at * rate);
    for (let i = 0; i < length * rate && (round || start + i < out.length); i++) out[(start + i) % out.length]! += sound(i / rate) * Math.min(1, i / 60);
  };
  return {
    /** `edge`: overtones, which are all a phone's speaker has to give of a low note. */
    pluck(at: number, n: number, loud: number, length = 0.48, edge = 0) {
      const f = note(n);
      add(at, length, (t) => loud * Math.exp(-t * (1.6 / length)) * Math.min(1, (length - t) * 40) * (Math.sin(6.2832 * f * t) + 0.5 * Math.exp(-t * 6) * Math.sin(12.566 * f * t) + 0.28 * Math.exp(-t * 14) * Math.sin(18.85 * f * t)
        + (edge && edge * Math.exp(-t * 9) * (Math.sin(25.133 * f * t) + 0.6 * Math.sin(37.699 * f * t)))));
    },
    brush(at: number, loud: number, length: number) { let low = 0; add(at, length, (t) => { const n = noise(); low += (n - low) * 0.35; return loud * (n - low) * Math.exp(-t * (5 / length)); }); },
    drum(at: number, loud: number) { add(at, 0.25, (t) => loud * Math.exp(-t * 16) * Math.sin(6.2832 * (48 * t + 2.2 * (1 - Math.exp(-t * 30))))); },
    stab(at: number, notes: readonly number[], loud: number, length: number) { for (const n of notes) { const f = note(n + 24); add(at, length, (t) => loud * Math.exp(-t * (3.5 / length)) * (Math.sin(6.2832 * f * t) + 0.3 * Math.sin(12.566 * f * t) * Math.exp(-t * 5))); } },
    /** An electric piano, soft: it comes in round, and a chord hangs for as long as it is held. */
    keys(at: number, notes: readonly number[], loud: number, length: number) {
      for (const n of notes) { const w = 6.2832 * note(n + 24); add(at, length, (t) => loud * Math.min(1, t * 70, (length - t) * 7) * Math.exp(-t * 0.9) * Math.sin(w * t + (0.25 + 0.7 * Math.exp(-t * 5)) * Math.sin(w * t))); }
    },
    /** A small wooden bar with a felt mallet. For a melody. */
    mallet(at: number, n: number, loud: number, length: number) {
      const w = 6.2832 * note(n + 24);
      add(at, length, (t) => loud * Math.min(1, t * 200, (length - t) * 12) * (Math.exp(-t * 2.2) * Math.sin(w * t) + 0.22 * Math.exp(-t * 7) * Math.sin(2 * w * t) + 0.12 * Math.exp(-t * 28) * Math.sin(3.98 * w * t)));
    },
    /** A brush drawn over the skin: it swells and goes. */
    swish(at: number, loud: number, length: number) { let low = 0, soft = 0; add(at, length, (t) => { const n = noise(); low += (n - low) * 0.25; soft += (n - low - soft) * 0.6; return loud * soft * Math.sin(Math.PI * t / length) ** 2; }); },
  };
}

/** Four bars, and who plays in them. */
interface Verse { line: readonly number[]; chords: readonly (readonly number[])[]; drum: boolean; /** How loud. */ brush: number; stabs: readonly number[]; edge: number }
export const VERSE: Verse = { line: LINE, chords: HOME, drum: true, brush: 1, stabs: [1, 6, 9, 14], edge: 0 };

/** One beat, the `i`th of its verse. */
export function playBeat(to: Band, at: number, i: number, v: Verse = VERSE): void {
  i %= 16;
  to.pluck(at, v.line[i]!, 0.42, 0.48, v.edge);
  if (i % 4 === 3) to.pluck(at + LATE, v.line[(i + 1) % 16]! - 1, 0.22, 0.16, v.edge);
  if (v.brush) to.brush(at, 0.1 * v.brush, 0.12);
  if (i % 2) { if (v.brush) { to.brush(at, 0.26 * v.brush, 0.17); to.brush(at + LATE, 0.08 * v.brush, 0.08); } } else if (v.drum) to.drum(at, 0.5);
  if (v.stabs.includes(i)) to.stab(at + LATE, v.chords[i >> 2]!, 0.05, 0.3);
}

/** Under a game the brushes are softer than in the promo, or they would be as loud as a dealt card. */
const plain: Verse = { ...VERSE, brush: 0.6, edge: 0.3 }, away: Verse = { ...plain, line: DOWN, chords: AWAY };
/** Eight verses, so 32 bars. The first is the promo's. Someone always sits out somewhere, or an evening of it would grate. */
const VERSES: readonly Verse[] = [
  plain, { ...plain, stabs: [6, 14] }, away, { ...plain, drum: false, stabs: [] },
  { ...away, drum: false, stabs: [1, 9] }, { ...plain, line: UP }, { ...plain, drum: false, brush: 0, stabs: [14] }, { ...plain, line: UP, stabs: [6] },
];
export const LOOP_SECONDS = VERSES.length * 16 * BEAT;

/** The whole loop. It takes a while, so the game has a worker do it. */
export function loop(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(LOOP_SECONDS * rate), to = band(out, rate, true);
  VERSES.forEach((v, k) => { for (let i = 0; i < 16; i++) playBeat(to, (k * 16 + i) * BEAT, i, v); });
  return out;
}
