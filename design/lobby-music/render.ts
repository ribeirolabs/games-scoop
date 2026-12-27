/**
 * The three tunes for outside a game, as files to listen to, each going over into the table's tune as in the game: node design/lobby-music/render.ts
 * Prints what can be measured. Needs ffmpeg.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bar } from '../../apps/web/src/kit/lobby/bar.ts';
import { hum } from '../../apps/web/src/kit/lobby/hum.ts';
import { lobbyLoop, LOBBY_RATE } from '../../apps/web/src/kit/lobby/index.ts';
import { slow } from '../../apps/web/src/kit/lobby/slow.ts';
import type { LobbyTune } from '../../apps/web/src/kit/lobby/tune.ts';
import { loop } from '../../apps/web/src/kit/tune.ts';

const RATE = 48000, here = import.meta.dirname, temp = mkdtempSync(join(tmpdir(), 'lobby-'));
/** Name, tune, the beat to begin on, and how many before someone deals. */
const PIECES: [string, LobbyTune, number, number][] = [['a-slow-hand', slow, 0, 36], ['b-late-bar', bar, 0, 42], ['c-something-to-hum', hum, 32, 56]];
/** The same for all, so that they compare as they would in the game. The game itself plays at 0.12. */
const GAIN = 0.8;

function wav(name: string, a: Float32Array, rate: number): string {
  const file = join(temp, `${name}.wav`), b = Buffer.alloc(44 + a.length * 4);
  b.write('RIFF'); b.writeUInt32LE(36 + a.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(a.length * 4, 40);
  a.forEach((v, i) => b.writeFloatLE(v, 44 + i * 4));
  writeFileSync(file, b);
  return file;
}
const loudness = (file: string, filter = '') => Number(/I:\s+(-?[\d.]+) LUFS/.exec(spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `${filter}ebur128`, '-f', 'null', '-']).stderr.toString().split('Summary').pop()!)![1]);
const peak = (a: Float32Array) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** Without most of what a phone's speaker does not give. */
const PHONE = 'highpass=f=200:p=2,highpass=f=200:p=2,', SMALL = 'highpass=f=400:p=2,highpass=f=400:p=2,';
function measure(name: string, a: Float32Array, rate: number) {
  const file = wav(name, a, rate), jump = (from: number, to: number) => { let m = 0; for (let i = from; i < to; i++) m = Math.max(m, Math.abs(a[(i + 1) % a.length]! - a[i % a.length]!)); return m; };
  let quiet = 0, most = 0; // the longest stretch under -50 dB
  for (let i = 0; i < a.length; i++) { quiet = Math.abs(a[i]!) < 0.003 ? quiet + 1 : 0; most = Math.max(most, quiet); }
  const all = loudness(file), phone = loudness(file, PHONE), small = loudness(file, SMALL);
  return { seconds: a.length / rate, MB: +(a.length * 4 / 1e6).toFixed(1), peak: +peak(a).toFixed(2), LUFS: all, 'over 200 Hz': phone, 'over 400 Hz': small, 'step at seam': +jump(a.length - 100, a.length + 100).toFixed(4), 'biggest step': +jump(0, a.length - 1).toFixed(4), 'longest gap s': +(most / rate).toFixed(2) };
}

const table = loop(RATE), rows: Record<string, object> = { table: measure('table', table, RATE) };
for (const [name, tune, first, beats] of PIECES) {
  const began = performance.now(), own = lobbyLoop(tune);
  const ms = Math.round(performance.now() - began);
  rows[name] = { ...measure(name, own, LOBBY_RATE), ms };
  // As kit/music.ts does it: the table's tune on a beat, and the lobby's gone down by then.
  const lobby = lobbyLoop(tune, RATE), deal = beats * tune.beat, out = new Float32Array((deal + 9) * RATE);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE, falling = Math.exp(-Math.max(0, t - (deal - 0.3)) / 0.2), coming = t < deal ? 0 : 1 - Math.exp(-(t - deal) / 0.02);
    const end = Math.min(1, (deal + 9 - t) / 1.5), start = Math.min(1, t / 0.05);
    out[i] = GAIN * end * start * (lobby[(i + Math.round(first * tune.beat * RATE)) % lobby.length]! * falling + (coming && coming * table[i - Math.round(deal * RATE)]!));
  }
  // Loudness over a second, before and after: no hole and no bump.
  const rms = (from: number, to: number) => { const part = out.subarray(Math.round(from * RATE), Math.round(to * RATE)); return +(10 * Math.log10(part.reduce((s, v) => s + v * v, 0) / part.length)).toFixed(1); };
  Object.assign(rows[name], { 'pass, dB': [rms(deal - 3, deal - 0.3), rms(deal - 0.3, deal), rms(deal, deal + 0.5), rms(deal + 0.5, deal + 4)].join(' ') });
  if (peak(out) >= 1) console.log(name, 'clips', peak(out));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', wav('x', out, RATE), '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', join(here, `${name}.m4a`)]);
}
console.table(rows);
rmSync(temp, { recursive: true });
