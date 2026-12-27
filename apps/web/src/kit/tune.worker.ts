import { LOBBY, LOBBY_RATE, lobbyLoop } from './lobby/index.ts';
import { BEAT, loop } from './tune.ts';

export type Tune = 'table' | 'lobby';
/** `rate`: of the audio. The lobby's has its own, half as fine. */
export interface Asked { tune: Tune; rate: number }
export interface Made { samples: Float32Array<ArrayBuffer>; rate: number; /** Seconds a beat takes. */ beat: number }

onmessage = ({ data: { tune, rate } }: MessageEvent<Asked>) => {
  const made: Made = tune === 'lobby' ? { samples: lobbyLoop(), rate: LOBBY_RATE, beat: LOBBY.beat } : { samples: loop(rate), rate, beat: BEAT };
  postMessage(made, { transfer: [made.samples.buffer] });
};
