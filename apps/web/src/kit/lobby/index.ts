import { band } from '../tune.ts';
import { hum } from './hum.ts';

/** The one the game plays. To have another, put `slow` or `bar` here. */
export const LOBBY = hum;
/** Half of what audio usually has: enough for what these instruments give, and half the memory. */
export const LOBBY_RATE = 24000;
export const LOBBY_SECONDS = LOBBY.beat * LOBBY.beats;

export function lobbyLoop(tune = LOBBY, rate = LOBBY_RATE): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(tune.beat * tune.beats * rate));
  tune.play(band(out, rate, true));
  return out.map((v) => v * tune.gain);
}
