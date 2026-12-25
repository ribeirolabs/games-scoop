// All made here, no files. Ported from design/feel/page.html. Keep each sound behind its name in S.
import { onSettings, settings } from '../settings.ts';
import { follow, hush, touched } from './music.ts';

let ac: AudioContext | null = null;
let out: GainNode;
let noise: AudioBuffer;
/** When a real gesture last asked for sound, and when it first asked without getting any. In performance.now() time. */
let asked = -Infinity, waiting: number | null = null;
/** The page was out of sight, or something took the audio away, since it was made. */
let away = false;
const GRACE = 300, STUCK = 1000;

/**
 * iPhone and iPad only, from iOS 16.4: how the phone treats this page's audio. Left alone, silent mode mutes it. 'playback' is
 * heard like a video, but stops music from other apps, so it is held only while sounds or music are on and the page is in sight.
 * No type does one without the other. A Mac has this too and does not need it: it has no touch screen.
 */
const phone = typeof navigator !== 'undefined' && /^(iP|Mac)/.test(navigator.platform ?? '') && navigator.maxTouchPoints > 0
  ? (navigator as Navigator & { audioSession?: { type: string } }).audioSession : undefined;
export const playsInSilentMode = !!phone;
function treatAs(type: 'playback' | 'auto'): void {
  try { if (phone) phone.type = type; } catch { /* then silent mode mutes it, as before */ }
}

/** With both switches off there is no audio at all. */
const wanted = (): boolean => settings().sound || settings().music;
/**
 * Tells the music what it can play on. On an iPhone it waits for the touch after a lock or another app: until then this audio
 * may be dead, and someone may have put on music of their own.
 */
const tellMusic = (): void => follow(ac, !document.hidden && !(phone && away));

/** Starts the audio, or starts it again. Only works during a gesture; `unlock` below sees to those, so calling this is a head start. */
export function wake(): void {
  if (!wanted()) return; // even audio at volume 0 would stop the music from other apps
  if (ac) { if (ac.state !== 'running') ac.resume().then(() => { waiting = null; }, () => { /* not a gesture for this browser: the next one tries again */ }); return; }
  treatAs('playback'); // before the audio is made
  try {
    const mine = ac = new AudioContext(); away = false;
    mine.addEventListener('statechange', () => { if (mine === ac && mine.state === 'interrupted') { away = true; tellMusic(); } }); // iOS: a call, a lock
    out = ac.createGain(); out.gain.value = settings().sound ? 0.55 : 0;
    const cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    if (ac.state !== 'running') wake(); // Safari starts it asleep, even in a gesture
    tellMusic();
  } catch { ac = null; treatAs('auto') }
}
const running = (): boolean => ac?.state === 'running';
function drop(): void { follow(null, false); ac?.close().catch(() => { /* already gone */ }); ac = null; waiting = null; }
/** The end of a touch counts as a gesture for audio, its start does not. So this listens to every gesture on the page, whatever the screen. */
function unlock(): void {
  const now = performance.now();
  // After a lock or another app, iOS can say it is running and play nothing, or stay asleep for good. New audio made during
  // a gesture is what works when the page opens, so do not trust the old one. The same if it was asked a while ago and still sleeps.
  if (ac && (away || (!running() && waiting !== null && now - waiting > STUCK))) drop();
  touched();
  if (running()) { waiting = null; return; }
  waiting ??= now;
  asked = now;
  wake();
  if (running()) waiting = null;
}
if (typeof document !== 'undefined') {
  // Capturing, so it runs before the button or the card makes its sound.
  for (const name of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(name, unlock, true);
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') unlock(); }, true);
  // Back from another app or a locked screen. Some browsers allow this without a touch.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { if (ac) { wake(); tellMusic(); } return; } // on an iPhone still as 'auto': only a touch may stop someone's music
    away = true;
    tellMusic();
    // 'playback' would go on behind a locked screen, with a player on it. Audio paused from here gets neither.
    if (phone) { treatAs('auto'); ac?.suspend().catch(() => { /* already gone */ }); }
  });
}
/** Sounds made while asleep would pile up and all play at once on waking. Only the one from the gesture that wakes it may wait. */
const heard = (): boolean => !!ac && settings().sound && (running() || performance.now() - asked < GRACE);

function tone(f: number, len = .12, vol = .2, type: OscillatorType = 'triangle', to = f, at = 0): void {
  if (!ac || !heard()) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02);
}
export function hiss(f: number, len = .05, vol = .25, to = f, q = 1.2, at = 0): void {
  if (!ac || !heard()) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + len);
}
const SCALE = [0, 3, 5, 7, 10], note = (i: number) => 261.6 * 2 ** ((SCALE[i % 5]! + 12 * Math.floor(i / 5)) / 12); // C minor pentatonic, climbing
/** The music steps back for a big moment. Not when the sounds are off: then there is nothing to make room for. */
const room = (to: number, seconds: number): void => { if (settings().sound) hush(to, seconds); };
/** Every sound by name, so any of them can become a sample later. */
export const S = {
  pick: () => { hiss(3200, .04, .22); tone(520, .05, .06) },
  drop: () => { hiss(1500, .06, .4, 700); tone(170, .07, .22, 'sine', 90) },
  over: () => tone(900, .025, .05, 'square'),
  deal: (i: number) => hiss(2200 + i * 90, .05, .28, 1200),
  flip: () => { room(.6, 1.2); hiss(4200, .03, .2); hiss(1800, .04, .2, 1800, 1.2, .03) },
  // your cards turning over: a crisp snap each, rising, then the hand settles
  reveal: (i: number) => { hiss(2400 + i * 210, .045, .5, 5200, .9); hiss(900, .03, .3, 500, 1, .022); tone(note(i * .5 | 0) * 2, .07, .1, 'triangle', note(i * .5 | 0) * 2, .015) },
  settle: () => { hiss(1300, .09, .5, 500, .8); tone(150, .1, .3, 'sine', 80); tone(note(7), .25, .1); tone(note(9), .3, .09, 'triangle', note(9), .05) },
  tick: (i: number) => { room(.6, .9); const f = note(i); tone(f, .16, .22); tone(f * 2, .09, .09, 'sine'); hiss(5200, .015, .08) },
  win: (i: number) => { room(.6, 1.2); const f = note(i); [1, 1.5, 2].forEach((m, k) => tone(f * m, .3, .12, 'triangle', f * m, k * .045)); hiss(7000, .12, .07) },
  lose: () => { room(.6, 1.2); tone(196, .28, .2, 'triangle', 130); tone(98, .3, .2, 'sine', 70) },
  tie: () => tone(330, .12, .12),
  beat: () => { room(.12, 1.4); tone(72, .16, .55, 'sine', 42); tone(72, .13, .35, 'sine', 42, .17) },
  sweep: () => { hiss(500, .42, .5, 4200, .8); for (let i = 0; i < 7; i++) hiss(2600, .03, .18, 2600, 1.2, i * .05) },
  slam: (big: boolean) => { room(.12, big ? 2.6 : 2); tone(150, .5, .8, 'sine', 34); hiss(900, .22, .7, 160, .6); [130.8, 196, 233.1, 311.1, big ? 466.2 : 392].forEach((f, i) => { tone(f, big ? 1.5 : 1, .1, 'sawtooth', f, .02); tone(f * 1.006, big ? 1.5 : 1, .06, 'sawtooth', f * 1.006, .02 + i * .004) }) },
  stamp: () => { tone(210, .16, .7, 'sine', 60); hiss(1200, .07, .7, 400) },
  coin: (i: number) => { tone(1200 + i * 55, .05, .07, 'square'); tone(1800 + i * 80, .09, .06, 'triangle', 1800 + i * 80, .02) },
  cat: () => { tone(620, .16, .12, 'triangle', 980); tone(980, .22, .11, 'triangle', 520, .15) },
  clock: (k: number) => { room(k > 5 ? .45 : .2, 1.3); const u = 10 - k; tone(700 + u * 28, .05, .16 + u * .02, 'square', 420); hiss(3000, .02, .2); if (k <= 5) { tone(66, .15, .5, 'sine', 40); tone(196 * 2 ** (u / 12), .22, .1, 'sawtooth') } },
  half: () => { tone(620, .035, .12, 'square', 420); hiss(3000, .015, .12) },
  knock: () => { tone(190, .07, .5, 'sine', 90); hiss(800, .03, .4); tone(190, .07, .5, 'sine', 90, .12); hiss(800, .03, .4, 800, 1.2, .12) },
  bonus: (v: number) => { const big = v >= 12, up = v >= 6; room(big ? .25 : .6, 1.2); [0, 2, 4, ...(up ? [5, 7] : []), ...(big ? [9, 10, 12] : [])].forEach((i, k) => { tone(note(i + 3), .28, .15, 'triangle', note(i + 3), k * .055); tone(note(i + 3) * 2, .12, .05, 'square', note(i + 3) * 2, k * .055) }); hiss(6500, big ? .5 : .2, .1, 9000); if (big) tone(90, .4, .6, 'sine', 40) },
  sink: () => { room(.12, 2); [311.1, 293.7, 246.9, 196].forEach((f, i) => tone(f, i === 3 ? .9 : .24, .16, 'sawtooth', i === 3 ? f * .8 : f, i * .17)); tone(98, .9, .5, 'sine', 38, .5) },
  rise: (len: number, i: number) => { tone(110 * 2 ** (i / 6), len, .16, 'sawtooth', 220 * 2 ** (i / 6)); hiss(300, len, .2, 1600 + i * 300, .8) },
  land: (i: number) => { tone(150, .22, .7, 'sine', 44); hiss(700, .09, .5, 260, .7); tone(note(i * 2), .3, .13); tone(note(i * 2 + 2), .3, .09, 'triangle', note(i * 2 + 2), .04) },
  roll: () => { room(.12, 1.6); for (let i = 0; i < 26; i++) hiss(1100 + i * 40, .035, .1 + i * .013, 700, .9, i * .042) },
  pass: (i: number) => { hiss(1200, .16, .3, 4200, .8); tone(note(i + 3), .12, .14, 'triangle', note(i + 5)) },
  up: () => { room(.2, 1.6); [233, 220, 156].forEach(f => tone(f, .8, .16, 'sawtooth', f * .97)); tone(110, .5, .6, 'sine', 40) },
  // experience: drops that glide up an octave as the bar fills, then a small bell. Quieter than any points, and rounder
  gain: (i: number) => { room(.6, .6); const f = note(i); tone(f / 2, .075, .1, 'sine', f); hiss(900 + i * 120, .03, .03, 1800 + i * 160, 2) },
  gained: (n: number) => { room(.6, .8); [10, ...(n > 20 ? [13] : []), ...(n > 45 ? [15] : [])].forEach((i, k) => { tone(note(i), .34, .1, 'sine', note(i), k * .06); tone(note(i) * 2, .12, .02, 'sine', note(i) * 2, k * .06) }) },
  level: (short: boolean) => { room(short ? .6 : .25, short ? .8 : 1.4); (short ? [10, 13] : [5, 8, 10, 13, 15]).forEach((i, k) => { tone(note(i), .3, .08, 'triangle', note(i), k * .06); tone(note(i) * 2, .5, .03, 'sine', note(i) * 2, k * .06) }); if (!short) { tone(131, .3, .12, 'sine', 65); hiss(3000, .3, .05, 8000, 1.2, .1) } },
  foul: () => { room(.2, 1.6); tone(180, .5, .5, 'sawtooth', 55); hiss(700, .3, .5, 120) },
};

onSettings(() => {
  // 'auto' first: iOS keeps hold of the phone's audio for as long as a type is asked for.
  if (!wanted()) { treatAs('auto'); drop(); }
  if (ac) out.gain.value = settings().sound ? 0.55 : 0;
});
