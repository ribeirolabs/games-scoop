import { onSettings, settings, type MusicLevel } from '../settings.ts';
import { LOOP_SECONDS } from './tune.ts';

/**
 * The music: one buffer that the browser repeats by itself, so nothing runs here while it plays and it cannot drift.
 * sound.ts owns the audio, with all that phones need, and says through `follow` what there is to play on.
 * It has its own way out, past the compressor of the sounds: they do not push each other down. `hush` makes the room.
 */
/** Medium is 5 dB lower against the sounds than in the promo. High is as in the promo, low is 5 dB below medium. */
const LEVEL: Record<MusicLevel, number> = { low: 0.07, medium: 0.12, high: 0.21 };
/** Seconds to come and go: with a game, and with the switch or after a pause. */
const GAME = 1.2, SWITCH = 0.25;

/** The games on the screen. Only ever one, but React may start the next before it ends the last. */
const games = new Set<object>();
let ac: AudioContext | null = null, may = false;
/** Made once and kept: it does not belong to one audio, and a lock takes the audio away. */
let tune: AudioBuffer | null = null, making: Worker | null = null;
/** What plays now. `came` is the second of the loop it would have been at when the audio began. */
let on: { source: AudioBufferSourceNode; fade: GainNode; level: number; room: GainNode; came: number; leaving: ReturnType<typeof setTimeout> | null } | null = null;
/** Where in the loop to go on from. */
let from = 0;
/** Another tab has it, until this one is touched. */
let elsewhere = false;
let tabs: BroadcastChannel | null = null;
try {
  tabs = new BroadcastChannel('scoop.music');
  tabs.onmessage = () => { elsewhere = true; sync(); };
} catch { /* an old browser: two tabs play twice */ }

/** From the deal to the last result. Returns how to stop. Between hands nothing happens, so it plays on. */
export function playMusic(): () => void {
  const game = {};
  games.add(game);
  sync(GAME);
  return () => { games.delete(game); sync(GAME); };
}

/** From sound.ts, whenever something may have changed. `free`: in sight, and the phone has not taken the audio away. */
export function follow(audio: AudioContext | null, free: boolean): void {
  if (audio !== ac) { cut(); ac = audio; }
  if (free && !may) elsewhere = false; // the tab that is looked at
  may = free;
  if (!may) cut();
  sync();
}
/** Somebody touched this tab, so the music belongs here. */
export function touched(): void {
  if (elsewhere) { elsewhere = false; sync(); }
}

function sync(seconds = SWITCH): void {
  const audio = settings().music ? ac : null, ready = !!audio && prepare(audio);
  if (!ready || !games.size || !may || elsewhere) {
    if (on) leave(seconds); else if (!games.size) from = 0;
    return;
  }
  if (!on) {
    const source = audio.createBufferSource(), fade = audio.createGain(), room = audio.createGain();
    source.buffer = tune; source.loop = true; fade.gain.value = 0;
    source.connect(fade); fade.connect(room); room.connect(audio.destination);
    source.start(0, from);
    on = { source, fade, level: 0, room, came: from - audio.currentTime, leaving: null };
    quiet = { to: 1, until: 0 };
    tabs?.postMessage(0);
  }
  const level = LEVEL[settings().musicLevel];
  if (on.leaving !== null) { clearTimeout(on.leaving); on.leaving = null; } else if (on.level === level) return;
  on.level = level;
  slide(on.fade.gain, level, seconds);
}
/** From wherever it is now. Four fifths of the way after half of `seconds`. */
function slide(gain: AudioParam, to: number, seconds: number): void {
  gain.cancelScheduledValues(ac!.currentTime);
  gain.setTargetAtTime(to, ac!.currentTime, seconds / 3.2);
}
function leave(seconds: number): void {
  if (on!.leaving !== null) return;
  slide(on!.fade.gain, 0, seconds / 1.6);
  on!.leaving = setTimeout(cut, seconds * 1000);
}
/** At once. Remembers where it was, unless the game is over. */
function cut(): void {
  if (!on) return;
  if (on.leaving !== null) clearTimeout(on.leaving);
  from = games.size ? (((on.came + ac!.currentTime) % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS : 0;
  try { on.source.stop(); } catch { /* the audio is already gone */ }
  for (const node of [on.source, on.fade, on.room]) node.disconnect();
  on = null;
}

/** Has the loop made, off the main thread, as soon as there is audio: long before the deal needs it. True when it is there. */
function prepare(audio: AudioContext): boolean {
  if (tune?.sampleRate === audio.sampleRate) return true;
  if (making) return false;
  const done = () => { making?.terminate(); making = null; };
  try {
    making = new Worker(new URL('./tune.worker.ts', import.meta.url), { type: 'module' });
    making.onmessage = (e: MessageEvent<Float32Array<ArrayBuffer>>) => {
      done();
      tune = new AudioBuffer({ length: e.data.length, sampleRate: e.data.length / LOOP_SECONDS });
      tune.copyToChannel(e.data, 0);
      sync(GAME);
    };
    making.onerror = done; // then no music, until something changes
    making.postMessage(audio.sampleRate);
  } catch { making = null; }
  return false;
}

/** How far it has stepped back, and until when, in the audio's own time. */
let quiet = { to: 1, until: 0 };
/** Steps back for something that matters: down to `to`, for at least `seconds`, then slowly up again. */
export function hush(to: number, seconds: number): void {
  if (!on || !ac) return;
  const now = ac.currentTime, still = now < quiet.until;
  if (still && to >= quiet.to && now + seconds <= quiet.until) return;
  quiet = { to: still ? Math.min(to, quiet.to) : to, until: Math.max(now + seconds, still ? quiet.until : 0) };
  const { gain } = on.room;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(quiet.to, now, 0.05);
  gain.setTargetAtTime(1, quiet.until, 0.6);
}

onSettings(() => sync());
