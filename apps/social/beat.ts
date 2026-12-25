import { band, BEAT, playBeat } from '../web/src/kit/tune.ts';

/** The promo's music: the game's own tune, cut to the film. */
const RATE = 48000;

/** `quiet` are stretches without music. `end`: the last beat, which rings out. */
export function beat(seconds: number, from: number, quiet: [number, number][], end: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * RATE)), to = band(out, RATE);
  for (let i = 0, at = from; at < end - 0.01; i++, at += BEAT) if (!quiet.some(([a, b]) => at >= a - 0.01 && at < b - 0.01)) playBeat(to, at, i);
  to.pluck(end, 0, 0.5, 2.4);
  to.drum(end, 0.5);
  to.brush(end, 0.2, 0.6);
  to.stab(end, [0, 3, 7, 10, 14], 0.07, 2.4);
  return out;
}
