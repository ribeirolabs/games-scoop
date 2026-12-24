import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { FPS } from './player.ts';
import { PARTS } from './parts.ts';
import { filmCard } from './picture.ts';

/** `npm run join -- <folder>` puts the parts that `video.ts` left there into one film, with a card at each end and a list of times. */
const dir = process.argv[2]!, RATE = 48000;
/** A few seconds of this part open the film, from this second on. */
const FIRST = { name: 'friends', from: Number(process.argv[3] ?? 0), seconds: 3.6 };
const ffmpeg = (...args: string[]) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
const installed = '/opt/pw-browsers/chromium';
const coded = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-maxrate', '6M', '-bufsize', '12M', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-g', '120', '-video_track_timescale', '60000'];

const browser = await chromium.launch(existsSync(installed) ? { executablePath: installed } : {}), page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [name, address] of [['open', ''], ['close', 'scoop.ribeirolabs.games']] as const) {
  await page.setContent(filmCard(address));
  await page.evaluate(() => Promise.all([document.fonts.load('336px Jacquard'), document.fonts.load('72px Jersey')]));
  await page.screenshot({ path: `${dir}/${name}.png` });
}
await browser.close();

/** Every stretch is a whole number of pictures, and has exactly as much sound as pictures. That keeps the two together to the end. */
const stretches: { file: string; says: string; frames: number }[] = [], sound: Buffer[] = [];
const samples = (frames: number) => Math.round((frames * RATE) / FPS);
function add(file: string, says: string, frames: number, heard?: Buffer): void {
  const all = Buffer.alloc(samples(frames) * 2);
  heard?.copy(all, 0, 0, Math.min(heard.length, all.length));
  // No click where it is cut.
  const last = Math.min(RATE * 0.12, samples(frames));
  for (let i = 0; i < last; i++) { const at = all.length - 2 * (i + 1); all.writeInt16LE(Math.round((all.readInt16LE(at) * i) / last), at); }
  stretches.push({ file, says, frames });
  sound.push(all);
}
const card = (name: string, seconds: number) => { const file = `${dir}/${name}-cut.mp4`; ffmpeg('-loop', '1', '-framerate', String(FPS), '-i', `${dir}/${name}.png`, '-frames:v', String(seconds * FPS), ...coded, file); return file; };

const first = readFileSync(`${dir}/${FIRST.name}.pcm`), n = Math.round(FIRST.seconds * FPS), from = Math.round(FIRST.from * FPS);
ffmpeg('-i', `${dir}/${FIRST.name}.mp4`, '-vf', `trim=start_frame=${from}:end_frame=${from + n},setpts=PTS-STARTPTS`, ...coded, `${dir}/first-cut.mp4`);
add(`${dir}/first-cut.mp4`, 'A scoop, from later on', n, first.subarray(samples(from) * 2));
add(card('open', 1.5), 'The name', 1.5 * FPS);
for (const { name, says } of PARTS) {
  const { frames } = JSON.parse(readFileSync(`${dir}/${name}.json`, 'utf8')) as { frames: number };
  ffmpeg('-i', `${dir}/${name}.mp4`, '-frames:v', String(frames), ...coded, `${dir}/${name}-cut.mp4`);
  add(`${dir}/${name}-cut.mp4`, says, frames, readFileSync(`${dir}/${name}.pcm`));
}
add(card('close', 4), 'The name and the address', 4 * FPS);

writeFileSync(`${dir}/list.txt`, stretches.map(({ file }) => `file '${file}'`).join('\n'));
writeFileSync(`${dir}/all.pcm`, Buffer.concat(sound));
// One change of level for all of it, and a ceiling for the few loudest hits.
ffmpeg('-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-f', 's16le', '-ar', String(RATE), '-ac', '1', '-i', `${dir}/all.pcm`, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
  '-af', 'volume=15dB,alimiter=limit=0.8:attack=2:release=60:level=disabled', '-c:a', 'aac', '-b:a', '160k', '-ac', '2', '-movflags', '+faststart', `${dir}/scoop.mp4`);

let at = 0;
const time = (frames: number) => { const s = Math.floor(frames / FPS); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const list = stretches.map(({ says, frames }) => { const line = `${time(at)}  ${says} (${Math.round(frames / FPS)} s)`; at += frames; return line; });
writeFileSync(`${dir}/times.txt`, `${list.join('\n')}\n${time(at)}  End\n`);
console.log(readFileSync(`${dir}/times.txt`, 'utf8'));
