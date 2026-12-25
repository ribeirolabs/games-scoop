import { expect, test } from 'vitest';
import { band, BEAT, loop, LOOP_SECONDS, playBeat } from '../src/kit/tune.ts';

const RATE = 16000, tune = loop(RATE);
const peak = (a: Float32Array) => a.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

test('32 bars of four, a whole number of samples at the rates phones and computers use', () => {
  expect(LOOP_SECONDS).toBe(32 * 4 * BEAT);
  expect(tune).toHaveLength(64 * RATE);
  for (const rate of [44100, 48000]) expect(BEAT * rate % 1).toBe(0);
});

test('only real numbers, and never far over full: the game plays it at about a tenth', () => {
  expect(tune.every(Number.isFinite)).toBe(true);
  expect(peak(tune)).toBeGreaterThan(0.6);
  expect(peak(tune)).toBeLessThan(1.3);
});

test('no jump at the seam', () => {
  const around = [...tune.slice(-200), ...tune.slice(0, 200)], step = (a: ArrayLike<number>) => { let most = 0; for (let i = 1; i < a.length; i++) most = Math.max(most, Math.abs(a[i]! - a[i - 1]!)); return most; };
  expect(step(around)).toBeLessThan(step(tune) / 2);
  expect(Math.abs(tune[0]! - tune.at(-1)!)).toBeLessThan(0.02);
});

test('what rings past the end goes on at the start', () => {
  const once = new Float32Array(1000), round = new Float32Array(1000);
  band(once, 1000).drum(0.9, 1);
  band(round, 1000, true).drum(0.9, 1);
  expect(round.slice(900)).toEqual(once.slice(900));
  expect(peak(once.slice(0, 150))).toBe(0);
  expect(peak(round.slice(0, 150))).toBeGreaterThan(0.1);
});

test('no two verses in a row are the same, and it starts with the tune of the promo', () => {
  const verse = (k: number) => tune.slice(k * 8 * RATE, (k + 1) * 8 * RATE);
  for (let k = 0; k < 8; k++) {
    const a = verse(k), b = verse((k + 1) % 8);
    expect(peak(a.map((v, i) => v - b[i]!)), `${k}`).toBeGreaterThan(0.05);
  }
  const promo = new Float32Array(8 * RATE), to = band(promo, RATE);
  for (let i = 0; i < 16; i++) playBeat(to, i * BEAT, i);
  const first = verse(0), dot = (a: Float32Array, b: Float32Array) => a.reduce((sum, v, i) => sum + v * b[i]!, 0);
  expect(dot(promo, first) / Math.sqrt(dot(promo, promo) * dot(first, first))).toBeGreaterThan(0.95);
});
