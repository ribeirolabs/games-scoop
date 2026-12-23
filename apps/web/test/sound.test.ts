import { afterEach, beforeEach, expect, test, vi } from 'vitest';

/** A browser that only starts audio inside the gestures phones accept. */
let allowed = false, stuck = false, now = 0;
const made: FakeAudio[] = [];
class FakeAudio extends EventTarget {
  state: string = allowed ? 'running' : 'suspended';
  currentTime = 0; sampleRate = 8; destination = {}; started = 0;
  /** The first gain made: the volume of everything. */
  gain: ReturnType<typeof param> | null = null;
  constructor() { super(); made.push(this); }
  resume() {
    if (stuck) return new Promise<void>(() => {});
    if (!allowed) return Promise.reject(new Error('NotAllowedError'));
    this.state = 'running';
    return Promise.resolve();
  }
  close() { this.state = 'closed'; return Promise.resolve(); }
  private node() { return { connect() {}, gain: param(), frequency: param(), Q: param(), stop() {}, start: () => { this.started++; } }; }
  createGain() { const node = this.node(); this.gain ??= node.gain; return node; }
  createDynamicsCompressor() { return this.node(); }
  createOscillator() { return this.node(); }
  createBufferSource() { return this.node(); }
  createBiquadFilter() { return this.node(); }
  createBuffer() { return { getChannelData: () => new Float32Array(8) }; }
}
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });

let page: EventTarget, doc: EventTarget & { hidden: boolean };
const load = async () => ({ ...(await import('../src/kit/sound.ts')), ...(await import('../src/settings.ts')) });
/** Fires an event; audio may start during it only if `ok`. */
function fire(name: string, ok: boolean, more: object = {}, on: EventTarget = page): void {
  allowed = ok;
  on.dispatchEvent(Object.assign(new Event(name), more));
  allowed = false;
}
const touch = () => {
  fire('pointerdown', false, { pointerType: 'touch' });
  fire('pointerup', true, { pointerType: 'touch' });
};

beforeEach(() => {
  vi.resetModules();
  made.length = 0; allowed = stuck = false; now = 0;
  page = new EventTarget();
  doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('AudioContext', FakeAudio);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test('a screen that only wakes it when a finger goes down still gets sound when the finger lifts', async () => {
  const { wake } = await load();
  page.addEventListener('pointerdown', wake);
  fire('pointerdown', false, { pointerType: 'touch' });
  expect(made[0]!.state).toBe('suspended');
  fire('pointerup', true, { pointerType: 'touch' });
  expect(made).toHaveLength(1);
  expect(made[0]!.state).toBe('running');
});

test.each(['pointerup', 'touchend', 'click', 'keydown'])('the first %s starts it on any screen', async (name) => {
  await load();
  fire(name, true);
  expect(made[0]!.state).toBe('running');
});

test('a mouse starts it on the press, a finger does not', async () => {
  await load();
  fire('pointerdown', true, { pointerType: 'touch' });
  expect(made).toHaveLength(0);
  fire('pointerdown', true, { pointerType: 'mouse' });
  expect(made[0]!.state).toBe('running');
});

test.each(['suspended', 'interrupted'])('comes back with the next touch after being %s', async (state) => {
  await load();
  touch();
  await Promise.resolve();
  made[0]!.state = state;
  now += 60_000;
  touch();
  expect(made).toHaveLength(1);
  expect(made[0]!.state).toBe('running');
});

test('comes back by itself when the page is seen again, where the browser allows it', async () => {
  await load();
  fire('visibilitychange', true, {}, doc);
  expect(made).toHaveLength(0); // nothing to bring back yet
  touch();
  made[0]!.state = 'interrupted';
  fire('visibilitychange', true, {}, doc);
  expect(made[0]!.state).toBe('running');
});

test('after a lock the next touch makes new audio, even if the old one says it is running', async () => {
  const { S } = await load();
  touch();
  doc.hidden = true;
  fire('visibilitychange', false, {}, doc);
  doc.hidden = false;
  fire('visibilitychange', false, {}, doc);
  expect(made[0]!.state).toBe('running'); // what iOS can say while playing nothing
  touch();
  S.over();
  expect(made).toHaveLength(2);
  expect(made[0]!.state).toBe('closed');
  expect(made[1]!.state).toBe('running');
  expect(made[1]!.started).toBe(1);
  touch();
  expect(made).toHaveLength(2); // once is enough
});

test('the same after a call, which does not hide the page', async () => {
  await load();
  touch();
  made[0]!.state = 'interrupted';
  made[0]!.dispatchEvent(new Event('statechange'));
  made[0]!.state = 'running';
  touch();
  expect(made).toHaveLength(2);
  expect(made[1]!.state).toBe('running');
});

test('starts over when it stays asleep through a gesture', async () => {
  await load();
  touch();
  made[0]!.state = 'interrupted';
  stuck = true;
  touch();
  now += 200;
  touch(); // too soon to give up
  expect(made).toHaveLength(1);
  now += 1500;
  stuck = false;
  touch();
  expect(made).toHaveLength(2);
  expect(made[0]!.state).toBe('closed');
  expect(made[1]!.state).toBe('running');
});

test('sounds do not pile up while asleep', async () => {
  const { S } = await load();
  touch();
  S.over();
  expect(made[0]!.started).toBe(1);
  made[0]!.state = 'interrupted';
  now += 5000;
  S.over();
  expect(made[0]!.started).toBe(1);
});

test('the Sound setting still silences it', async () => {
  const { S, changeSettings } = await load();
  touch();
  expect(made[0]!.gain!.value).toBe(0.55);
  changeSettings({ sound: false });
  S.over();
  expect(made[0]!.gain!.value).toBe(0);
  expect(made[0]!.started).toBe(0);
  changeSettings({ sound: true });
  S.over();
  expect(made[0]!.gain!.value).toBe(0.55);
  expect(made[0]!.started).toBe(1);
});
