import { afterEach, beforeEach, expect, test, vi } from 'vitest';

/** Sound and music together, on audio that only starts in a touch. What is heard is what is started and not stopped. */
let allowed = false;
const made: FakeAudio[] = [], workers: FakeWorker[] = [], tabs: FakeTabs[] = [];
interface Source { loop: boolean; from: number; stopped: boolean; music: boolean; tune: string; at: number; fade: Param }
class Param {
  value = 1; to = 1; log: number[] = [];
  setValueAtTime() {} exponentialRampToValueAtTime() {} cancelScheduledValues() {}
  when = 0;
  setTargetAtTime(to: number, when = 0) { this.to = to; this.when = when; this.log.push(to); }
}
class FakeAudio extends EventTarget {
  state = allowed ? 'running' : 'suspended'; currentTime = 0; sampleRate = 48000; destination = {}; sources: Source[] = [];
  constructor() { super(); made.push(this); }
  resume() { if (!allowed) return Promise.reject(new Error('NotAllowedError')); this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  private node() { return { connect() {}, disconnect() {}, gain: new Param(), frequency: new Param(), Q: new Param(), start() {}, stop() {} }; }
  createGain() { return this.node(); }
  createDynamicsCompressor() { return this.node(); }
  createOscillator() { return this.node(); }
  createBiquadFilter() { return this.node(); }
  createBuffer() { return { getChannelData: () => new Float32Array(8) }; }
  createBufferSource() {
    const source: Source = { loop: false, from: 0, stopped: false, music: false, tune: '', at: 0, fade: new Param() }, all = this.sources;
    return Object.assign(this.node(), source, {
      connect(to: { gain?: Param }) { if (to.gain) source.fade = to.gain; },
      start(this: { loop: boolean; buffer?: unknown }, at: number, from = 0) { const music = this.buffer instanceof FakeBuffer; Object.assign(source, { loop: this.loop, from, music, at, tune: music ? (this.buffer as FakeBuffer).tune : '' }); all.push(source); },
      stop() { source.stopped = true; },
    });
  }
}
class FakeBuffer {
  sampleRate: number; duration: number; tune = '';
  constructor(o: { sampleRate: number; length: number }) { this.sampleRate = o.sampleRate; this.duration = o.length / o.sampleRate; }
  copyToChannel(from: { tune: string }) { this.tune = from.tune; }
}
class FakeWorker {
  onmessage: ((e: { data: object }) => void) | null = null; onerror: (() => void) | null = null; rate = 0; tune = ''; ended = false;
  constructor() { workers.push(this); }
  postMessage(asked: { rate: number; tune: string }) { Object.assign(this, asked); }
  terminate() { this.ended = true; }
  finish() {
    const rate = this.tune === 'lobby' ? 24000 : this.rate;
    this.onmessage!({ data: { samples: { length: rate * 64, tune: this.tune }, rate, beat: 0.5 } });
  }
}
class FakeTabs { onmessage: (() => void) | null = null; sent = 0; constructor() { tabs.push(this); } postMessage() { this.sent++; } }

let page: EventTarget, doc: EventTarget & { hidden: boolean };
const load = async () => ({ ...(await import('../src/kit/sound.ts')), ...(await import('../src/kit/music.ts')), ...(await import('../src/settings.ts')) });
const touch = () => { allowed = true; page.dispatchEvent(Object.assign(new Event('pointerup'), { pointerType: 'touch' })); allowed = false; };
const show = (seen: boolean, ok = seen) => { doc.hidden = !seen; allowed = ok; doc.dispatchEvent(new Event('visibilitychange')); allowed = false; };
/** Every source of music that has not been stopped, whatever audio it is on. */
const playing = () => made.flatMap((a) => (a.state === 'closed' ? [] : a.sources.filter((s) => s.music && !s.stopped)));
const started = () => made.flatMap((a) => a.sources.filter((s) => s.music)).length;
/** The tune is ready and a game is on. */
async function game(change: object = {}) {
  const all = await load();
  all.changeSettings(change);
  touch();
  workers.at(-1)?.finish();
  return { ...all, stop: all.playMusic() };
}
function onPhone() {
  const session = { type: 'auto' };
  vi.stubGlobal('navigator', { platform: 'iPhone', maxTouchPoints: 5, audioSession: session });
  return session;
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  made.length = workers.length = tabs.length = 0; allowed = false;
  page = new EventTarget();
  doc = Object.assign(new EventTarget(), { hidden: false });
  for (const [name, fake] of Object.entries({ AudioContext: FakeAudio, AudioBuffer: FakeBuffer, Worker: FakeWorker, BroadcastChannel: FakeTabs, document: doc, addEventListener: page.addEventListener.bind(page) })) vi.stubGlobal(name, fake);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test('nothing before a touch. The table’s tune is made by then, ready for the deal', async () => {
  const { playMusic } = await load();
  expect(made).toHaveLength(0);
  touch();
  expect(workers).toHaveLength(1);
  workers[0]!.finish();
  expect(workers[0]!.ended).toBe(true);
  expect(playing()).toHaveLength(0);
  playMusic();
  expect(playing()).toMatchObject([{ loop: true, from: 0 }]);
});

test('a game opened by its link starts it with the first touch', async () => {
  const { playMusic } = await load();
  playMusic();
  expect(made).toHaveLength(0);
  touch();
  workers[0]!.finish();
  expect(playing()).toHaveLength(1);
});

test('one of it, however often a screen comes and goes', async () => {
  const { playMusic, stop } = await game();
  stop();
  const again = playMusic(), other = playMusic(); // React strict mode, and the next game before the last has gone
  again();
  vi.advanceTimersByTime(5000);
  expect(playing()).toHaveLength(1);
  expect(started()).toBe(1);
  expect(playing()[0]!.fade.to).toBeGreaterThan(0);
  other();
  other();
  expect(playing()[0]!.fade.to).toBe(0); // gently
  vi.advanceTimersByTime(5000);
  expect(playing()).toHaveLength(0);
});

test('the next game starts from the top', async () => {
  const { playMusic, stop } = await game();
  made[0]!.currentTime = 100;
  stop();
  vi.advanceTimersByTime(5000);
  playMusic();
  expect(playing()).toMatchObject([{ from: 0 }]);
});

test.each([
  { sound: true, music: true, audio: 1, tunes: 1 }, { sound: false, music: true, audio: 1, tunes: 1 },
  { sound: true, music: false, audio: 1, tunes: 0 }, { sound: false, music: false, audio: 0, tunes: 0 },
])('on a phone with sound $sound and music $music', async ({ sound, music, audio, tunes }) => {
  const session = onPhone();
  const { S } = await game({ sound, music });
  expect(made).toHaveLength(audio);
  expect(playing()).toHaveLength(tunes);
  expect(workers).toHaveLength(tunes);
  expect(session.type).toBe(audio ? 'playback' : 'auto');
  S.drop();
  expect(made[0]?.sources.filter((s) => !s.music) ?? []).toHaveLength(sound ? 1 : 0);
});

test('the switch works in the middle of a game, and it goes on where it was', async () => {
  const { changeSettings } = await game();
  made[0]!.currentTime = 70;
  changeSettings({ music: false });
  vi.advanceTimersByTime(300);
  expect(playing()).toHaveLength(0);
  expect(made[0]!.state).toBe('running'); // for the card sounds
  changeSettings({ music: true });
  expect(playing()).toHaveLength(0); // it was not kept
  workers.at(-1)!.finish();
  expect(playing()).toHaveLength(1);
  expect(playing()[0]!.from).toBeCloseTo(6);
  changeSettings({ sound: false });
  expect(playing()).toHaveLength(1);
});

test('a louder or softer choice slides what is playing, and starts nothing new', async () => {
  const { changeSettings } = await game(), level = () => playing()[0]!.fade.to, medium = level();
  changeSettings({ musicLevel: 'high' });
  const high = level();
  changeSettings({ musicLevel: 'low' });
  expect(level()).toBeLessThan(medium);
  expect(high).toBeGreaterThan(medium);
  changeSettings({ music: false });
  changeSettings({ music: true, musicLevel: 'high' });
  expect(level()).toBe(high);
  expect(started()).toBe(1);
});

test('a level nobody knows is the usual one', async () => {
  vi.stubGlobal('localStorage', { getItem: () => '{"music":true,"musicLevel":"deafening"}', setItem() {} });
  expect((await load()).settings()).toMatchObject({ music: true, musicLevel: 'medium' });
});

test('off and on faster than it fades', async () => {
  const { changeSettings } = await game();
  for (let i = 0; i < 9; i++) { changeSettings({ music: false }); changeSettings({ music: true }); }
  vi.advanceTimersByTime(5000);
  expect(started()).toBe(1);
  expect(playing()).toHaveLength(1);
});

test('with both off there is no audio at all, on any device', async () => {
  const { changeSettings, wake } = await game();
  changeSettings({ music: false });
  changeSettings({ sound: false });
  expect(made[0]!.state).toBe('closed');
  touch();
  expect(made).toHaveLength(1);
  changeSettings({ music: true });
  allowed = true; wake(); // the switch does this in the same tap
  expect(workers).toHaveLength(2); // made again: with Music off it is not kept
  workers[1]!.finish();
  expect(playing()).toHaveLength(1);
});

test('silent when hidden, back when seen, where it was', async () => {
  await game();
  made[0]!.currentTime = 10;
  show(false);
  expect(playing()).toHaveLength(0);
  made[0]!.currentTime = 500;
  show(true);
  expect(playing()).toHaveLength(1);
  expect(playing()[0]!.from).toBeCloseTo(10);
  touch(); // makes new audio
  expect(made).toHaveLength(2);
  expect(playing()).toHaveLength(1);
});

test('an iPhone after a lock: quiet until the touch, for whoever plays music of their own', async () => {
  const session = onPhone();
  await game();
  show(false);
  expect(session.type).toBe('auto');
  show(true);
  expect(playing()).toHaveLength(0);
  touch();
  expect(session.type).toBe('playback');
  expect(made).toHaveLength(2);
  expect(playing()).toHaveLength(1);
  expect(workers).toHaveLength(1);
});

test('the same after a call', async () => {
  onPhone();
  await game();
  made[0]!.state = 'interrupted';
  made[0]!.dispatchEvent(new Event('statechange'));
  expect(playing()).toHaveLength(0);
  touch();
  expect(playing()).toHaveLength(1);
  expect(made[1]!.sources).toHaveLength(1);
});

test('two tabs next to each other: only the one touched last', async () => {
  await game();
  expect(tabs[0]!.sent).toBe(1);
  tabs[0]!.onmessage!(); // the other one started
  vi.advanceTimersByTime(300);
  expect(playing()).toHaveLength(0);
  touch();
  expect(playing()).toHaveLength(1);
  expect(tabs[0]!.sent).toBe(2);
});

test('it steps back for the big moments, and the smaller one after does not undo that', async () => {
  const { S } = await game(), gains: Param[] = [];
  const { hush } = await import('../src/kit/music.ts'), before = Param.prototype.setTargetAtTime;
  vi.spyOn(Param.prototype, 'setTargetAtTime').mockImplementation(function (this: Param, to: number) { if (!gains.includes(this)) gains.push(this); before.call(this, to); });
  S.slam(false);
  expect(gains).toHaveLength(1);
  expect(gains[0]!.log).toEqual([0.12, 1]);
  hush(0.6, 1);
  expect(gains[0]!.log).toEqual([0.12, 1]);
  hush(0.6, 9);
  expect(gains[0]!.log).toEqual([0.12, 1, 0.12, 1]);
  vi.restoreAllMocks();
});

test('with the sounds off there is nothing to step back for', async () => {
  const { S } = await game({ sound: false });
  const spy = vi.spyOn(Param.prototype, 'setTargetAtTime');
  S.slam(true);
  expect(spy).not.toHaveBeenCalled();
  spy.mockRestore();
});

test('no worker, no music, and the game goes on', async () => {
  vi.stubGlobal('Worker', class { constructor() { throw new Error('blocked'); } });
  const { S } = await game();
  expect(playing()).toHaveLength(0);
  expect(() => S.drop()).not.toThrow();
});

/** The app is open, both tunes are ready, and nobody plays yet. */
async function lobby(change: object = {}) {
  const all = await load();
  all.changeSettings(change);
  const close = all.playLobby();
  touch();
  while (workers.some((w) => !w.ended)) workers.find((w) => !w.ended)!.finish();
  return { ...all, close };
}
const tunes = () => playing().map((s) => s.tune);

test('outside a game: silent until a touch, then the lobby’s tune, softly. It is made first, and the table’s after it', async () => {
  const { playLobby } = await load();
  playLobby();
  expect(made).toHaveLength(0);
  touch();
  expect(workers.map((w) => w.tune)).toEqual(['lobby']);
  workers[0]!.finish();
  expect(tunes()).toEqual(['lobby']);
  expect(workers.map((w) => w.tune)).toEqual(['lobby', 'table']);
  workers[1]!.finish();
  touch();
  expect(tunes()).toEqual(['lobby']);
  expect(started()).toBe(1);
  expect(workers).toHaveLength(2);
});

test('into a game on the lobby’s next beat, and back to where the lobby was', async () => {
  const { playMusic } = await lobby();
  made[0]!.currentTime = 10.1;
  const stop = playMusic(), [old, table] = playing();
  expect(table).toMatchObject({ tune: 'table', from: 0 });
  expect(table!.at).toBeCloseTo(10.5);
  expect(table!.fade).toMatchObject({ to: 0.12, when: table!.at });
  expect(old!.fade.to).toBe(0);
  expect(old!.fade.when).toBeCloseTo(10.2); // out of the way by then
  made[0]!.currentTime = 12;
  vi.advanceTimersByTime(1900);
  expect(tunes()).toEqual(['table']);
  made[0]!.currentTime = 80;
  stop();
  expect(tunes()).toEqual(['table', 'lobby']);
  expect(playing()[1]!.from).toBeCloseTo(12);
  vi.advanceTimersByTime(1500);
  expect(tunes()).toEqual(['lobby']);
});

test('with too little of the beat left it takes the one after', async () => {
  const { playMusic } = await lobby();
  made[0]!.currentTime = 10.4;
  playMusic();
  expect(playing()[1]!.at).toBeCloseTo(11);
});

test('in and out of a game faster than it fades', async () => {
  const { playMusic } = await lobby();
  for (let i = 0; i < 9; i++) playMusic()();
  vi.advanceTimersByTime(5000);
  expect(tunes()).toEqual(['lobby']);
  expect(playing()[0]!.fade.to).toBe(0.12);
  expect(started()).toBe(2);
  playMusic();
  vi.advanceTimersByTime(5000);
  expect(tunes()).toEqual(['table']);
  expect(playing()[0]!.fade.to).toBe(0.12);
});

test('dealt before the table’s tune is there: the lobby’s plays on until it is', async () => {
  const { playMusic, playLobby } = await load();
  playLobby();
  touch();
  workers[0]!.finish();
  playMusic();
  vi.advanceTimersByTime(5000);
  expect(tunes()).toEqual(['lobby']);
  workers[1]!.finish();
  vi.advanceTimersByTime(5000);
  expect(tunes()).toEqual(['table']);
});

test('if the table’s tune cannot be made, the lobby’s does not stay in the game', async () => {
  const { playMusic, playLobby } = await load();
  playLobby();
  touch();
  workers[0]!.finish();
  playMusic();
  workers[1]!.onerror!();
  vi.advanceTimersByTime(5000);
  expect(tunes()).toEqual([]);
});

test('a game opened by its link: the table’s tune first, and the lobby’s ready for later', async () => {
  const { playMusic, playLobby } = await load();
  const stop = playMusic();
  playLobby();
  touch();
  expect(workers.map((w) => w.tune)).toEqual(['table']);
  workers[0]!.finish();
  expect(tunes()).toEqual(['table']);
  expect(workers.map((w) => w.tune)).toEqual(['table', 'lobby']);
  workers[1]!.finish();
  expect(tunes()).toEqual(['table']);
  stop();
  vi.advanceTimersByTime(5000);
  expect(tunes()).toEqual(['lobby']);
});

test('Music off in the lobby: nothing is made, and what was being made stops', async () => {
  const { changeSettings } = await lobby({ music: false });
  expect(workers).toHaveLength(0);
  changeSettings({ music: true });
  expect(workers.map((w) => w.ended)).toEqual([false]);
  changeSettings({ music: false });
  expect(workers.map((w) => w.ended)).toEqual([true]);
  expect(playing()).toHaveLength(0);
});

test('an iPhone in the lobby with both off keeps its own audio, and after a lock it waits for a touch', async () => {
  const session = onPhone();
  const { changeSettings } = await lobby({ sound: false, music: false });
  expect(session.type).toBe('auto');
  expect(made).toHaveLength(0);
  changeSettings({ music: true });
  touch();
  while (workers.some((w) => !w.ended)) workers.find((w) => !w.ended)!.finish();
  expect(tunes()).toEqual(['lobby']);
  show(false);
  show(true);
  expect(playing()).toHaveLength(0);
  touch();
  expect(tunes()).toEqual(['lobby']);
});

test('two windows in the lobby: only the one touched last', async () => {
  await lobby();
  tabs[0]!.onmessage!();
  vi.advanceTimersByTime(300);
  expect(playing()).toHaveLength(0);
  touch();
  expect(tunes()).toEqual(['lobby']);
});

test('what steps back in the deal stays back when the table’s tune comes in', async () => {
  const { playMusic, S } = await lobby(), gains: Param[] = [], before = Param.prototype.setTargetAtTime;
  vi.spyOn(Param.prototype, 'setTargetAtTime').mockImplementation(function (this: Param, to: number, when?: number) { if (!gains.includes(this)) gains.push(this); before.call(this, to, when); });
  S.flip();
  playMusic();
  S.slam(false);
  expect(gains[0]!.log).toEqual([0.6, 1, 0.12, 1]); // one for both tunes
  vi.restoreAllMocks();
});
