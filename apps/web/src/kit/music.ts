import { onSettings, settings, type MusicLevel } from '../settings.ts';
import type { Asked, Made, Tune } from './tune.worker.ts';

/**
 * The music: the table's tune in a game, the lobby's everywhere else. Each is one buffer that the browser repeats by itself, so
 * nothing runs here while it plays and it cannot drift.
 * sound.ts owns the audio, with all that phones need, and says through `follow` what there is to play on.
 * It has its own way out, past the compressor of the sounds: they do not push each other down. `hush` makes the room.
 */
/** Medium is 5 dB lower against the sounds than in the promo. High is as in the promo, low is 5 dB below medium. The lobby's tune is softer by itself. */
const LEVEL: Record<MusicLevel, number> = { low: 0.07, medium: 0.12, high: 0.21 };
/** Seconds to come and go: with a game, and with the switch or after a pause. The lobby takes its time. */
const GAME = 1.2, SWITCH = 0.25, LOBBY = 2.4;
/** From the lobby into a game: the lobby starts to go this long before the beat on which the table's tune comes in. */
const BREATH = 0.3;

/** The games on the screen. Only ever one, but React may start the next before it ends the last. */
const games = new Set<object>(), lobbies = new Set<object>();
let ac: AudioContext | null = null, may = false;
/** Made once and kept for as long as Music is on: they do not belong to one audio, and a lock takes the audio away. */
const tunes = new Map<Tune, { buffer: AudioBuffer; beat: number }>(), making = new Map<Tune, Worker>();
/** `came` is the second of the loop it would have been at when the audio began. */
interface Voice { source: AudioBufferSourceNode; fade: GainNode; level: number; came: number; leaving: ReturnType<typeof setTimeout> | null }
/** What plays now. Two only while one goes over into the other. */
const on = new Map<Tune, Voice>();
/** Where in each loop to go on from. */
const from: Record<Tune, number> = { table: 0, lobby: 0 };
/** Another tab has it, until this one is touched. */
let elsewhere = false;
let tabs: BroadcastChannel | null = null;
try {
  tabs = new BroadcastChannel('scoop.music');
  tabs.onmessage = () => { elsewhere = true; sync(); };
} catch { /* an old browser: two tabs play twice */ }

function plays(where: Set<object>): () => void {
  const one = {};
  where.add(one);
  sync(GAME);
  return () => { where.delete(one); sync(GAME); };
}
/** From the deal to the last result. Returns how to stop. Between hands nothing happens, so it plays on. */
export const playMusic = (): (() => void) => plays(games);
/** For as long as the app is there. A game goes before it. */
export const playLobby = (): (() => void) => plays(lobbies);

/** From sound.ts, whenever something may have changed. `free`: in sight, and the phone has not taken the audio away. */
export function follow(audio: AudioContext | null, free: boolean): void {
  if (audio !== ac) { cutAll(); ac = audio; room = null; }
  if (free && !may) elsewhere = false; // the tab that is looked at
  may = free;
  if (!may) cutAll();
  sync();
}
/** Somebody touched this tab, so the music belongs here. */
export function touched(): void {
  if (elsewhere) { elsewhere = false; sync(); }
}

function sync(seconds = SWITCH): void {
  const audio = settings().music ? ac : null, here: Tune | null = games.size ? 'table' : lobbies.size ? 'lobby' : null;
  const ready = !!audio && prepare(audio, here ?? 'table'), now = audio && may && !elsewhere ? here : null;
  // Until the table's tune is there, the lobby's plays on into the game.
  for (const tune of on.keys()) if (tune !== now && !(now === 'table' && making.has(now))) leave(tune, seconds);
  if (!games.size && !on.has('table')) from.table = 0;
  if (!settings().music) forget();
  if (!audio || !now || !ready) return;
  const level = LEVEL[settings().musicLevel], was = on.get(now);
  if (!was) { start(audio, now, level, seconds); return; }
  if (was.leaving !== null) { clearTimeout(was.leaving); was.leaving = null; } else if (was.level === level) return;
  was.level = level;
  slide(was.fade.gain, level, seconds);
}
function start(audio: AudioContext, tune: Tune, level: number, seconds: number): void {
  const { buffer } = tunes.get(tune)!, before = on.get('lobby'), source = audio.createBufferSource(), fade = audio.createGain();
  if (!on.size) tabs?.postMessage(0);
  if (!room) { room = audio.createGain(); room.connect(audio.destination); quiet = { to: 1, until: 0 }; }
  source.buffer = buffer; source.loop = true; fade.gain.value = 0;
  source.connect(fade); fade.connect(room);
  let at = audio.currentTime;
  if (tune === 'table' && before) {
    // On the lobby's next beat that leaves it time to go.
    const { beat } = tunes.get('lobby')!, left = beat - (before.came + at) % beat;
    at += left < BREATH ? left + beat : left;
    fade.gain.setTargetAtTime(level, at, 0.02);
    if (before.leaving !== null) clearTimeout(before.leaving);
    before.fade.gain.cancelScheduledValues(audio.currentTime);
    before.fade.gain.setTargetAtTime(0, at - BREATH, 0.2);
    before.leaving = setTimeout(() => cut('lobby'), (at - audio.currentTime + 1) * 1000);
  } else if (tune === 'lobby' && seconds === GAME) fade.gain.setTargetAtTime(level, on.size ? at + GAME / 3 : at, LOBBY / 3.2);
  else slide(fade.gain, level, seconds);
  source.start(at, from[tune]);
  on.set(tune, { source, fade, level, came: from[tune] - at, leaving: null });
}
/** From wherever it is now. Four fifths of the way after half of `seconds`. */
function slide(gain: AudioParam, to: number, seconds: number): void {
  gain.cancelScheduledValues(ac!.currentTime);
  gain.setTargetAtTime(to, ac!.currentTime, seconds / 3.2);
}
function leave(tune: Tune, seconds: number): void {
  const voice = on.get(tune)!;
  if (voice.leaving !== null) return;
  slide(voice.fade.gain, 0, seconds / 1.6);
  voice.leaving = setTimeout(() => { cut(tune); if (!settings().music) forget(); }, seconds * 1000);
}
/** At once. Remembers where it was, unless the game is over. */
function cut(tune: Tune): void {
  const voice = on.get(tune);
  if (!voice) return;
  if (voice.leaving !== null) clearTimeout(voice.leaving);
  from[tune] = tune === 'lobby' || games.size ? Math.max(0, voice.came + ac!.currentTime) % voice.source.buffer!.duration : 0;
  try { voice.source.stop(); } catch { /* the audio is already gone */ }
  for (const node of [voice.source, voice.fade]) node.disconnect();
  on.delete(tune);
}
function cutAll(): void { for (const tune of [...on.keys()]) cut(tune); }
/** With Music off nothing is made or kept, once it has faded. */
function forget(): void {
  for (const worker of making.values()) worker.terminate();
  making.clear();
  if (!on.size) tunes.clear();
}

/** Has a loop made, off the main thread, as soon as there is audio: long before the deal needs it. True when it is there. */
function prepare(audio: AudioContext, tune: Tune): boolean {
  const kept = tunes.get(tune);
  if (kept && (tune === 'lobby' || kept.buffer.sampleRate === audio.sampleRate)) return true;
  if (making.has(tune)) return false;
  try {
    const worker = new Worker(new URL('./tune.worker.ts', import.meta.url), { type: 'module' });
    const done = () => { worker.terminate(); making.delete(tune); };
    making.set(tune, worker);
    worker.onmessage = ({ data: { samples, rate, beat } }: MessageEvent<Made>) => {
      done();
      const buffer = new AudioBuffer({ length: samples.length, sampleRate: rate });
      buffer.copyToChannel(samples, 0);
      tunes.set(tune, { buffer, beat });
      sync(GAME);
      // Then the other one, so that it is there in time.
      if (ac && settings().music && (tune === 'lobby' || lobbies.size)) prepare(ac, tune === 'lobby' ? 'table' : 'lobby');
    };
    // Then none of this one, until something changes. The lobby's does not stay in the game for it.
    worker.onerror = () => { done(); if (tune === 'table' && games.size && on.has('lobby')) leave('lobby', GAME); };
    worker.postMessage({ tune, rate: audio.sampleRate } satisfies Asked);
  } catch { making.delete(tune); }
  return false;
}

/** How far it has stepped back, and until when, in the audio's own time. */
let quiet = { to: 1, until: 0 };
/** What all music goes through, so that a new one steps back too. */
let room: GainNode | null = null;
/** Steps back for something that matters: down to `to`, for at least `seconds`, then slowly up again. */
export function hush(to: number, seconds: number): void {
  if (!on.size || !room || !ac) return;
  const now = ac.currentTime, still = now < quiet.until;
  if (still && to >= quiet.to && now + seconds <= quiet.until) return;
  quiet = { to: still ? Math.min(to, quiet.to) : to, until: Math.max(now + seconds, still ? quiet.until : 0) };
  const { gain } = room;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(quiet.to, now, 0.05);
  gain.setTargetAtTime(1, quiet.until, 0.6);
}

onSettings(() => sync());
