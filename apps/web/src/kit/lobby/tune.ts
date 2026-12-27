import type { Band } from '../tune.ts';

/** Music for outside a game. Around for ever: `band` puts what rings past the end at the start. */
export interface LobbyTune {
  /** Seconds a beat takes. The table's tune comes in on one. */
  beat: number;
  beats: number;
  /** Against the table's tune, about 4 dB softer. On a phone's speaker, where the table's bass is mostly lost, 1 or 2. */
  gain: number;
  play(to: Band): void;
}
