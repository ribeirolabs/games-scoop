import { CLOCK, DEFAULT_SETTINGS } from '@scoop/rules';
import { describe, expect, test } from 'vitest';
import { GRACE_MS, readMessage, readSettings, restoreTable, wakeAt } from '../src/index.ts';
import { Host } from './harness.ts';

const withClock = (clock: unknown) => ({ ...DEFAULT_SETTINGS, clock });

describe('the clock setting', () => {
  test('takes every 15 seconds from 0:30 to 5:00, and nothing else', () => {
    const taken = Array.from({ length: 1000 }, (_, s) => s - 100).filter((s) => readSettings(withClock(s)));
    expect(taken).toEqual(Array.from({ length: 19 }, (_, i) => 30 + i * 15));
    for (const bad of [90.5, 30.000001, '90', null, undefined, NaN, Infinity, -30, [90], true, {}]) expect(readSettings(withClock(bad)), String(bad)).toBeNull();
    expect(readMessage(JSON.stringify({ type: 'settings', settings: withClock(150) }))).toEqual({ type: 'settings', settings: withClock(150) });
    expect(readMessage(JSON.stringify({ type: 'settings', settings: withClock(151) }))).toBeNull();
  });

  test('only the host changes it, and the round lasts that long', () => {
    for (const clock of [CLOCK.min, 150, CLOCK.max]) {
      const h = new Host();
      h.join('P0'); h.join('P1');
      const settings = { ...h.table.settings, clock };
      expect(h.say(1, { type: 'settings', settings }).error).toBe('not-allowed');
      expect(h.say(0, { type: 'settings', settings }).error).toBeNull();
      expect(h.view(1).settings.clock).toBe(clock);
      h.say(1, { type: 'ready', ready: true });
      h.say(0, { type: 'start' });
      expect(h.table.deadline).toBe(h.now + clock * 1000);
      h.set(0);
      h.pass(clock * 1000 + GRACE_MS - 1);
      expect(h.table.phase).toBe('arranging');
      h.pass(1);
      expect(h.table.phase).toBe('showdown');
    }
  });

  test('with the longest clock a lost seat is still held for a minute, and nobody waits for it after that', () => {
    const h = new Host({ clock: CLOCK.max }).start(3);
    h.drop(2);
    h.pass(60_000);
    expect(h.seat(2).away).toBe(true);
    expect(h.table.phase).toBe('arranging');
    h.set(0); h.set(1);
    expect(h.table.phase).toBe('showdown');
  });

  test.each([60, 90, 120])('a match stored by the version before, at %i seconds, goes on', (clock) => {
    const h = new Host({ clock }).start(2), stored = JSON.parse(h.stored);
    expect(stored.v).toBe(1);
    expect(restoreTable(stored)).toEqual(stored);
    expect(readSettings(stored.settings)).toEqual(stored.settings);
    expect(wakeAt(restoreTable(stored)!)).toBe(h.now + clock * 1000 + GRACE_MS);
  });
});
