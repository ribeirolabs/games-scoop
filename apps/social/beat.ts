/** The promo's music, made here so it is nobody else's: a plucked bass, brushes and a soft drum, 120 to the minute, in the key of the game's own sounds. */
const RATE = 48000, BEAT = 0.5;
const note = (n: number) => 65.41 * 2 ** (n / 12); // 0 is a low C
/** Two bars of four, one note a beat. */
const LINE = [0, 3, 5, 6, 7, 10, 7, 3, 5, 8, 12, 8, 7, 5, 3, 2];

/** `quiet` are stretches without music. `end`: the last beat, which rings out. */
export function beat(seconds: number, from: number, quiet: [number, number][], end: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * RATE));
  let seed = 11;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823 - 1;
  const add = (at: number, length: number, sound: (t: number) => number) => {
    const start = Math.round(at * RATE);
    for (let i = 0; i < length * RATE && start + i < out.length; i++) out[start + i]! += sound(i / RATE) * Math.min(1, i / 60);
  };
  const pluck = (at: number, n: number, loud: number, length = 0.48) => {
    const f = note(n);
    add(at, length, (t) => loud * Math.exp(-t * (1.6 / length)) * Math.min(1, (length - t) * 40) * (Math.sin(6.2832 * f * t) + 0.5 * Math.exp(-t * 6) * Math.sin(12.566 * f * t) + 0.28 * Math.exp(-t * 14) * Math.sin(18.85 * f * t)));
  };
  const brush = (at: number, loud: number, length: number) => { let low = 0; add(at, length, (t) => { const n = noise(); low += (n - low) * 0.35; return loud * (n - low) * Math.exp(-t * (5 / length)); }); };
  const drum = (at: number, loud: number) => add(at, 0.25, (t) => loud * Math.exp(-t * 16) * Math.sin(6.2832 * (48 * t + 2.2 * (1 - Math.exp(-t * 30)))));
  const stab = (at: number, notes: number[], loud: number, length: number) => { for (const n of notes) { const f = note(n + 24); add(at, length, (t) => loud * Math.exp(-t * (3.5 / length)) * (Math.sin(6.2832 * f * t) + 0.3 * Math.sin(12.566 * f * t) * Math.exp(-t * 5))); } };

  for (let i = 0, at = from; at < end - 0.01; i++, at += BEAT) {
    if (quiet.some(([a, b]) => at >= a - 0.01 && at < b - 0.01)) continue;
    pluck(at, LINE[i % 16]!, 0.42);
    if (i % 4 === 3) pluck(at + BEAT * 0.66, LINE[(i + 1) % 16]! - 1, 0.22, 0.16);
    brush(at, 0.1, 0.12);
    if (i % 2) { brush(at, 0.26, 0.17); brush(at + BEAT * 0.66, 0.08, 0.08); } else drum(at, 0.5);
    if (i % 8 === 1 || i % 8 === 6) stab(at + BEAT * 0.66, i % 16 < 8 ? [3, 7, 10] : [5, 8, 12], 0.05, 0.3);
  }
  pluck(end, 0, 0.5, 2.4);
  drum(end, 0.5);
  brush(end, 0.2, 0.6);
  stab(end, [0, 3, 7, 10, 14], 0.07, 2.4);
  return out;
}
