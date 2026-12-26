import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { S } from '../src/kit/sound.ts';
import { fill, framesOf, still, type Frame } from '../src/xp/fill.ts';
import { levelOf, xpFor } from '../src/xp/xp.ts';

const kinds = (frames: Frame[]) => frames.map((f) => f.kind).filter((k) => k !== 'step');
const length = (from: number, to: number) => framesOf(from, to).at(-1)!.at;

describe('the steps of a gain', () => {
  it('climb within a level and end exactly there', () => {
    const frames = framesOf(20, 44);
    expect(kinds(frames)).toEqual([]);
    expect(frames.at(-1)).toMatchObject({ xp: 44, level: 1, part: 44 / 150, left: 106, note: 10 });
    frames.slice(1).forEach((f, i) => { expect(f.xp).toBeGreaterThan(frames[i]!.xp); expect(f.at).toBeGreaterThan(frames[i]!.at); expect(f.note).toBeGreaterThanOrEqual(frames[i]!.note); });
  });
  it('fill the bar, show the new level, empty it and go on', () => {
    const frames = framesOf(140, 164), at = frames.findIndex((f) => f.kind === 'level');
    expect(kinds(frames)).toEqual(['level', 'empty']);
    expect(frames[at - 1]).toMatchObject({ xp: 150, level: 1, part: 1, left: 0 });
    expect(frames[at]).toMatchObject({ level: 2, part: 1 });
    expect(frames[at + 1]).toMatchObject({ level: 2, part: 0, left: 225 });
    expect(frames.at(-1)).toMatchObject({ xp: 164, level: 2, part: 14 / 225 });
  });
  it('stop at an empty bar when it is exactly enough', () => {
    expect(framesOf(140, 150).at(-1)).toMatchObject({ kind: 'empty', xp: 150, level: 2, part: 0 });
  });
  it('go through every level when there are several, without taking forever', () => {
    const frames = framesOf(100, xpFor(7) + 5);
    expect(frames.filter((f) => f.kind === 'level').map((f) => f.level)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(frames.at(-1)).toMatchObject({ xp: xpFor(7) + 5, level: 7 });
    expect(frames.at(-1)!.at).toBeLessThan(3500);
  });
  it('are none for no gain', () => {
    expect(framesOf(44, 44)).toEqual([]);
    expect(framesOf(44, 40)).toEqual([]);
  });
  it('are fewer and sooner over for a small gain, and about a second at most', () => {
    expect(length(0, 10)).toBeLessThan(length(0, 24));
    expect(length(0, 24)).toBeLessThan(length(0, 60));
    expect(length(0, 140)).toBeLessThanOrEqual(800);
    expect(framesOf(0, 10)[0]!.note).toBeGreaterThan(framesOf(0, 60)[0]!.note);
  });
  it('always end where the levels say, from anywhere', () => {
    for (let from = 0; from < 700; from += 7) for (const gain of [1, 2, 3, 10, 50, 130, 900]) {
      const { level, into, of } = levelOf(from + gain);
      expect(framesOf(from, from + gain).at(-1)).toMatchObject({ xp: from + gain, level, part: into / of, left: of - into });
    }
  });
});

describe('running it', () => {
  let now: number, frame: (() => void) | null;
  const run = (ms: number) => { for (const end = now + ms; now < end && frame;) { const f = frame; frame = null; now += 16; f(); } };
  const start = (from: number, to: number, less = false) => {
    const seen: Frame[] = [], begun = vi.fn(), done = vi.fn(), it = fill({ from, to, pause: 400, less, show: (f) => seen.push(f), begun, done });
    return { ...it, seen, begun, done };
  };
  let sounds: string[];
  beforeEach(() => {
    now = 0; frame = null; sounds = [];
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => { frame = f; return 1; });
    vi.stubGlobal('cancelAnimationFrame', () => { frame = null; });
    for (const name of ['gain', 'gained', 'level'] as const) vi.spyOn(S, name).mockImplementation(() => { sounds.push(name); });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('waits, climbs, lands once and stops', () => {
    const it = start(20, 44);
    run(380);
    expect(it.seen).toEqual([still(20)]);
    expect(it.begun).not.toHaveBeenCalled();
    run(5000);
    expect(it.seen.at(-1)).toMatchObject({ xp: 44 });
    expect([it.begun.mock.calls.length, it.done.mock.calls]).toEqual([1, [[false]]]);
    expect(sounds.at(-1)).toBe('gained');
    expect(new Set(sounds.slice(0, -1))).toEqual(new Set(['gain']));
    expect(frame).toBeNull();
  });
  it('has a sound of its own for a level', () => {
    start(140, 164);
    run(5000);
    expect(sounds.filter((s) => s === 'level')).toHaveLength(1);
  });
  it('skipped in the pause or half way: the right end, at once, silent, once', () => {
    for (const ms of [100, 600, 900]) {
      const it = start(140, 164);
      run(ms);
      sounds.length = 0;
      it.finish();
      it.finish();
      run(5000);
      expect(it.seen.at(-1)).toMatchObject({ xp: 164, level: 2 });
      expect([it.begun.mock.calls.length, it.done.mock.calls]).toEqual([1, [[true]]]);
      expect(sounds).toEqual([]);
    }
  });
  it('taken off the page: nothing more is heard or said', () => {
    const it = start(20, 44);
    run(100);
    it.drop();
    run(5000);
    expect([it.begun.mock.calls.length, it.done.mock.calls.length, sounds.length]).toEqual([0, 0, 0]);
  });
  it('does not play what it missed while the page stood still', () => {
    const it = start(20, 80);
    run(500);
    sounds.length = 0;
    now += 60_000;
    run(16);
    expect(sounds.length).toBeLessThanOrEqual(1);
    expect(it.done).not.toHaveBeenCalled();
    run(5000);
    expect(it.seen.at(-1)).toMatchObject({ xp: 80 });
  });
  it('less motion: only the end, with one sound', () => {
    const a = start(20, 44, true), b = start(140, 164, true);
    expect([a.seen.map((f) => f.xp), b.seen.map((f) => f.xp)]).toEqual([[44], [164]]);
    expect([a.done.mock.calls.length, b.done.mock.calls.length, sounds]).toEqual([1, 1, ['gained', 'level']]);
    expect(frame).toBeNull();
  });
});
