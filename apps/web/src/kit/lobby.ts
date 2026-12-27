import { band, BEAT, type Band } from './tune.ts';

/** Music for outside a game. Around for ever: `band` puts what rings past the end at the start. */
export interface LobbyTune {
  /** Seconds a beat takes. The table's tune comes in on one. */
  beat: number;
  beats: number;
  /** Makes this one about 5 dB softer than the table's tune, and about the same on a phone's speaker, where the table's bass is mostly lost. */
  gain: number;
  play(to: Band): void;
}

type Bar = readonly [bass: number, fifth: number, chord: readonly number[]];
const Cm: Bar = [0, 7, [3, 7, 10]], Fm: Bar = [5, 0, [3, 8, 12]], Ab: Bar = [8, 3, [3, 7, 12]], Gm: Bar = [7, 2, [2, 5, 10]], Eb: Bar = [3, -2, [2, 7, 10]];
const VERSE = [Cm, Cm, Fm, Fm, Ab, Gm, Cm, Cm], BRIDGE = [Eb, Eb, Ab, Ab, Fm, Fm, Gm, Gm];
const BARS = [...VERSE, ...VERSE, ...BRIDGE, ...VERSE];
/** For each bar, the beat and the note. The same small rhythm throughout: long, short, long, then two to answer. */
type Tune = readonly (readonly (readonly [beat: number, note: number])[])[];
const TUNE: Tune = [
  [[0, 7], [1.5, 10], [2.5, 12]], [[1, 10], [2.5, 7]], [[0, 12], [1.5, 10], [2.5, 8]], [[1, 7], [2.5, 5]],
  [[0, 3], [1.5, 7], [2.5, 10]], [[1, 7], [2.5, 5]], [[0, 3], [1.5, 0]], [],
];
const AGAIN: Tune = [...TUNE.slice(0, 4), [[0, 3], [1.5, 7], [2.5, 12]], [[1, 10], [2.5, 14]], [[0, 12]], []];
const HIGHER: Tune = [
  [[0, 15], [2.5, 14]], [[1, 10]], [[0, 12], [2.5, 10]], [[1, 7]],
  [[0, 8], [1.5, 10], [2.5, 12]], [[1, 15], [2.5, 12]], [[0, 14]], [[1, 10], [2.5, 7]],
];
/** Then eight bars without it, so that it is good to have back. */
const MELODY = [...TUNE, ...AGAIN, ...HIGHER];

/** Something to hum: a little melody over a lazy bass, at the table's own pace but half as busy. Igor's pick of the three in design/lobby-music. */
export const LOBBY: LobbyTune = {
  beat: BEAT, beats: BARS.length * 4, gain: 0.68,
  play(to) {
    BARS.forEach(([bass, fifth, chord], k) => {
      const at = (b: number) => (k * 4 + b) * BEAT;
      to.pluck(at(0), bass, 0.42, 0.8, 0.35);
      to.pluck(at(2), fifth, 0.32, 0.7, 0.35);
      if (k % 2) to.pluck(at(3.5), BARS[(k + 1) % BARS.length]![0], 0.2, 0.24, 0.35);
      to.keys(at(k % 2 ? 0.5 : 0), chord, 0.05, k % 2 ? 1.6 : 1.9);
      if (k < 24) { to.brush(at(1), 0.09, 0.15); to.brush(at(3), 0.11, 0.17); if (k % 2) to.brush(at(2.5), 0.04, 0.08); }
      MELODY[k]?.forEach(([b, n], j, all) => to.mallet(at(b), n, 0.16, all[j + 1] ? 0.9 : 1.6));
    });
  },
};

/** Half of what audio usually has: enough for what these instruments give, and half the memory. */
export const LOBBY_RATE = 24000;

export function lobbyLoop(tune = LOBBY, rate = LOBBY_RATE): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(tune.beat * tune.beats * rate));
  tune.play(band(out, rate, true));
  return out.map((v) => v * tune.gain);
}
