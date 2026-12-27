import { describe, expect, test } from 'vitest';
import { bar } from '../src/kit/lobby/bar.ts';
import { hum } from '../src/kit/lobby/hum.ts';
import { LOBBY_RATE, lobbyLoop } from '../src/kit/lobby/index.ts';
import { slow } from '../src/kit/lobby/slow.ts';
import { loop } from '../src/kit/tune.ts';

const peak = (a: Float32Array) => a.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
const loud = (a: Float32Array) => Math.sqrt(a.reduce((sum, v) => sum + v * v, 0) / a.length);
const table = loop(LOBBY_RATE);

describe.each(Object.entries({ slow, bar, hum }))('%s', (_, tune) => {
  const made = lobbyLoop(tune);

  test('about a minute, and a whole number of samples to a beat', () => {
    expect(made.length / LOBBY_RATE).toBeCloseTo(tune.beat * tune.beats);
    expect(made.length / LOBBY_RATE).toBeGreaterThanOrEqual(45);
    expect(made.length / LOBBY_RATE).toBeLessThanOrEqual(70);
    expect(tune.beat * LOBBY_RATE % 1).toBeCloseTo(0);
  });

  test('only real numbers, never over full, and softer than the table', () => {
    expect(made.every(Number.isFinite)).toBe(true);
    expect(peak(made)).toBeLessThan(1);
    expect(loud(made)).toBeLessThan(loud(table) * 0.75);
    expect(loud(made)).toBeGreaterThan(loud(table) * 0.3);
  });

  test('no jump at the seam', () => {
    const step = (a: ArrayLike<number>) => { let most = 0; for (let i = 1; i < a.length; i++) most = Math.max(most, Math.abs(a[i]! - a[i - 1]!)); return most; };
    expect(step([...made.slice(-200), ...made.slice(0, 200)])).toBeLessThan(step(made) / 2);
  });
});
