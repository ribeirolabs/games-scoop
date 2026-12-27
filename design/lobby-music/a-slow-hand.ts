import { AWAY, DOWN, HOME, LINE, UP } from '../../apps/web/src/kit/tune.ts';
import type { LobbyTune } from '../../apps/web/src/kit/lobby.ts';

const BEAT = 0.75;
/** Four bars. `step`: a bass note every so many beats. `chords`: the beats of a bar on which one falls. */
interface Verse { line: readonly number[]; step: 1 | 2; chords: readonly (readonly number[])[]; on: readonly number[] }
const VERSES: readonly Verse[] = [
  { line: LINE, step: 1, chords: HOME, on: [0] },
  { line: LINE, step: 2, chords: HOME, on: [1, 2.66] },
  { line: DOWN, step: 1, chords: AWAY, on: [0] },
  { line: LINE, step: 1, chords: HOME, on: [] },
  { line: UP, step: 2, chords: HOME, on: [0, 2.66] },
];

/** The table's own line at two thirds of the pace: bass and long chords, nobody else. */
export const slow: LobbyTune = {
  beat: BEAT, beats: VERSES.length * 16, gain: 0.75,
  play(to) {
    VERSES.forEach(({ line, step, chords, on }, k) => {
      for (let i = 0; i < 16; i++) {
        const at = (k * 16 + i) * BEAT;
        if (i % step === 0) to.pluck(at, line[i]!, 0.4, 0.95 * step * BEAT, 0.35);
        if (i === 15) to.pluck(at + 0.66 * BEAT, 1, 0.18, 0.22, 0.35); // leans into the next verse
        if (i % 4 === 0) on.forEach((b, j) => to.keys(at + b * BEAT, chords[i >> 2]!, j ? 0.05 : 0.075, ((on[j + 1] ?? 4) - b) * BEAT + 0.1));
      }
    });
  },
};
