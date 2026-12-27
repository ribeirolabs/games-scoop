import type { LobbyTune } from '../../apps/web/src/kit/lobby.ts';
import type { Band } from '../../apps/web/src/kit/tune.ts';

/** Three to a bar, and a bar takes as long as one of the table's. */
const BEAT = 2 / 3, LATE = 0.66;
/** The bass note, then the chord above it. */
const Cm: Bar = [0, [3, 7, 10, 14]], Fm: Bar = [5, [3, 8, 12, 19]], Ab: Bar = [8, [0, 3, 7, 10]], Gm: Bar = [7, [2, 5, 10]], Eb: Bar = [3, [2, 7, 10, 17]], Bb: Bar = [-2, [2, 5, 12]];
type Bar = readonly [bass: number, chord: readonly number[]];
const VERSE = [Cm, Cm, Fm, Fm, Ab, Gm, Fm, Gm], BRIDGE = [Eb, Eb, Ab, Ab, Fm, Fm, Gm, Bb];
const BARS = [...VERSE, ...VERSE, ...BRIDGE, ...VERSE];
/** A few notes in the gaps: bar, beat, note. Most bars have none. */
const REPLIES = [[1, 1, 19], [1, 1.66, 22], [1, 2, 19], [3, 1, 15], [3, 2, 12], [7, 0.66, 14], [7, 1, 17], [7, 2, 14], [17, 1, 22], [17, 2, 19], [19, 1, 15], [19, 1.66, 19], [19, 2, 15], [23, 1, 17], [23, 2, 14], [26, 1, 15], [26, 1.66, 19], [27, 0, 17], [27, 2, 12], [30, 1, 12]] as const;

/** A brush drawn over the skin: it swells and goes. */
function swish({ add, noise }: Band, at: number, loud: number, length: number): void {
  let low = 0, soft = 0;
  add(at, length, (t) => { const n = noise(); low += (n - low) * 0.25; soft += (n - low - soft) * 0.6; return loud * soft * Math.sin(Math.PI * t / length) ** 2; });
}

/** A small bar, late: a slow waltz on an electric piano, with brushes. */
export const bar: LobbyTune = {
  beat: BEAT, beats: BARS.length * 3, gain: 0.75,
  play(to) {
    BARS.forEach(([bass, chord], k) => {
      const at = (b: number) => (k * 3 + b) * BEAT, next = BARS[(k + 1) % BARS.length]![0], calm = k >= 8 && k < 12;
      to.pluck(at(0), bass, 0.42, k % 2 ? 1.2 : 1.7, 0.35);
      if (k % 2) to.pluck(at(2), next + (next > bass ? -2 : 2), 0.26, 0.6, 0.35);
      to.keys(at(k % 4 === 2 ? LATE : 0), chord, 0.062, 1.75);
      if (calm) return; // the brushes sit out
      swish(to, at(0), 0.1, 0.62);
      to.brush(at(1), 0.12, 0.16);
      to.brush(at(2), 0.09, 0.14);
      if (k % 2) to.brush(at(2 + LATE), 0.05, 0.08);
    });
    for (const [k, b, n] of REPLIES) to.mallet((k * 3 + b) * BEAT, n, 0.1, 1.4);
  },
};
