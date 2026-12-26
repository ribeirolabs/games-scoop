import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { stayAwake } from '../src/kit/awake.ts';

const page = Object.assign(new EventTarget(), { hidden: false });
let locks: { released: boolean; release(): Promise<void> }[], request: ReturnType<typeof vi.fn>;
const settle = () => new Promise((r) => setTimeout(r));
const on = () => locks.filter((l) => !l.released).length;
beforeEach(() => {
  locks = [];
  page.hidden = false;
  request = vi.fn(async () => { const l = { released: false, release: async () => { l.released = true; } }; locks.push(l); return l; });
  const w = new EventTarget();
  vi.stubGlobal('document', page);
  vi.stubGlobal('navigator', { wakeLock: { request } });
  vi.stubGlobal('addEventListener', w.addEventListener.bind(w));
  vi.stubGlobal('removeEventListener', w.removeEventListener.bind(w));
  vi.stubGlobal('dispatchEvent', w.dispatchEvent.bind(w));
});
afterEach(() => vi.unstubAllGlobals());

test('on while playing, once, and off after', async () => {
  const stop = stayAwake();
  await settle();
  dispatchEvent(new Event('click'));
  await settle();
  expect([locks.length, on()]).toEqual([1, 1]);
  stop();
  expect(on()).toBe(0);
  dispatchEvent(new Event('click'));
  await settle();
  expect(locks).toHaveLength(1);
});
test('asks again on coming back', async () => {
  const stop = stayAwake();
  await settle();
  page.hidden = true;
  locks[0]!.released = true; // the browser does this
  page.dispatchEvent(new Event('visibilitychange'));
  await settle();
  expect(on()).toBe(0);
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  await settle();
  expect(on()).toBe(1);
  stop();
});
test('refused, the next tap tries again', async () => {
  request.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'));
  const stop = stayAwake();
  await settle();
  expect(on()).toBe(0);
  dispatchEvent(new Event('pointerup'));
  await settle();
  expect(on()).toBe(1);
  stop();
});
test('left before the answer came: let go at once', async () => {
  stayAwake()();
  await settle();
  expect([locks.length, on()]).toEqual([1, 0]);
});
test('nothing where the browser has none', () => {
  vi.stubGlobal('navigator', {});
  expect(() => stayAwake()()).not.toThrow();
});
