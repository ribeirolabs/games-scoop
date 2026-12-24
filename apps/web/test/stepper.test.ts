import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@scoop/rules';
import { TableForm } from '../src/screens/TableForm.tsx';
import { text } from '../src/text/index.ts';
import { REPEAT, Repeat } from '../src/ui/repeat.ts';

describe('press and hold', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it('leaves a tap to the click', () => {
    const repeat = new Repeat(), again = vi.fn(() => true);
    repeat.start(again);
    vi.advanceTimersByTime(REPEAT.after - 1);
    repeat.stop();
    vi.advanceTimersByTime(5_000);
    expect(again).not.toHaveBeenCalled();
    expect(repeat.isTap(1)).toBe(true);
  });
  it('goes on until let go, and the click at the end is not one more', () => {
    const repeat = new Repeat(), again = vi.fn(() => true);
    repeat.start(again);
    vi.advanceTimersByTime(REPEAT.after + 3 * REPEAT.every);
    repeat.stop();
    vi.advanceTimersByTime(5_000);
    expect(again).toHaveBeenCalledTimes(4);
    expect(repeat.isTap(1)).toBe(false);
    expect(repeat.isTap(0)).toBe(true); // Enter, afterwards
    repeat.start(again);
    expect(repeat.isTap(1)).toBe(true);
  });
  it('stops at the end', () => {
    const repeat = new Repeat();
    let left = 3;
    repeat.start(() => --left > 0);
    vi.advanceTimersByTime(60_000);
    expect(left).toBe(0);
  });
});

describe('the clock in the table settings', () => {
  const html = (clock: number) => renderToStaticMarkup(createElement(TableForm, { value: { ...DEFAULT_SETTINGS, clock }, onChange() {} }));
  const button = (clock: number, name: string) => html(clock).match(new RegExp(`<button[^>]*aria-label="${name}"[^>]*>`))![0];
  it('is a spin button that reads well', () => {
    expect(html(150)).toMatch(/role="spinbutton"[^>]*aria-valuenow="150" aria-valuemin="30" aria-valuemax="300" aria-valuetext="2 minutes 30 seconds">2:30</);
  });
  it('turns a button off at either end only', () => {
    const { less, more } = text.menus.table, off = 'aria-disabled="true"';
    expect([30, 45, 285, 300].map((s) => button(s, less).includes(off))).toEqual([true, false, false, false]);
    expect([30, 45, 285, 300].map((s) => button(s, more).includes(off))).toEqual([false, false, false, true]);
  });
  it('says any time in words', () => {
    const { clockAloud } = text.menus.table;
    expect([[0, 30], [1, 0], [1, 15], [2, 0], [5, 0]].map(([m, s]) => clockAloud(m!, s!))).toEqual(['30 seconds', '1 minute', '1 minute 15 seconds', '2 minutes', '5 minutes']);
  });
});
