import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, type Browser } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { beat } from './beat.ts';
import { openPart } from './open.ts';
import { PARTS, type Part } from './parts.ts';
import { filmCard, GAME, promoBack, promoWords, WINDOW } from './picture.ts';
import { FPS, Player } from './player.ts';

/**
 * `npm run promo -- <folder>`: half a minute that shows what the game is, upright, for Reels, Shorts and the like.
 * `npm run promo -- <folder> five foul` films only those again and puts it together from what is there.
 * There are 120 beats to the minute. Every cut falls on one, and so does the big moment of each shot.
 */
interface View { x: number; y: number; w: number }
interface Shot {
  name: string;
  part: Part;
  /** Second of the part it starts at, and how long it is. */
  from: number;
  seconds: number;
  /** What the camera has in the middle and how much of the width it sees, at the start and at the end. */
  view: [View, View];
  /** From which second of the shot. */
  words: [at: number, words: string][];
}
const part = (name: string) => PARTS.find((p) => p.name === name)!;
const whole = (y: number, w = 392): View => ({ x: 196, y, w });
const PLACES = ['back-room', 'night-train', 'laundromat', 'mountain-hut', 'aquarium', 'ships-cabin', 'projection-booth', 'rooftop'];

/** The same deal as in the film, played by someone in a hurry. */
const hurry: Part = {
  ...part('friends'), name: 'hurry',
  async play(p) {
    p.pace = 0.42;
    await p.wait(1900);
    const [spots] = await p.best(await p.cards());
    await p.place(2, spots!.slice(8), 'drag');
    await p.place(1, spots!.slice(3, 8));
    await p.place(0, spots!.slice(0, 3));
    await p.wait(4000);
  },
};
/** A hand lies there while the place around it changes on every beat. */
const places: Part = {
  ...part('place'), name: 'places', at: '#/alone/one/15',
  async play(p) {
    p.pace = 0.3;
    await p.wait(2600);
    const [spots] = await p.best(await p.cards());
    for (const [row, a, b] of [[2, 8, 13], [1, 3, 8], [0, 0, 3]] as const) await p.place(row, spots!.slice(a, b));
    while (p.frames < 12 * FPS) await p.wait(17);
    for (const room of PLACES) {
      await p.page.evaluate((r) => (window as never as { film: { room(r: string): void } }).film.room(r), room);
      await p.wait(500);
    }
    await p.wait(1000);
  },
};

const SHOTS: Shot[] = [
  { name: 'hook', part: part('friends'), from: 31.26, seconds: 2, view: [whole(318), whole(318, 362)], words: [[0, 'This is a scoop.']] },
  { name: 'hurry', part: hurry, from: 0, seconds: 5.5, view: [whole(365, 372), whole(365, 372)], words: [[0, 'Take 13 cards.'], [2, 'Make three hands.']] },
  { name: 'rows', part: part('friends'), from: 18.43, seconds: 2, view: [whole(268), whole(262, 376)], words: [[0, 'Beat your friends,\nrow by row.']] },
  { name: 'rows-2', part: part('friends'), from: 22.66, seconds: 1.5, view: [whole(268), whole(262, 376)], words: [[0, 'Beat your friends,\nrow by row.']] },
  { name: 'royal', part: part('royal'), from: 28.645, seconds: 2.5, view: [whole(268), whole(262, 372)], words: [[0, 'A great row pays extra.']] },
  { name: 'foul', part: part('foul'), from: 14.91, seconds: 2, view: [whole(350), whole(350, 372)], words: [[0, 'Wrong order?\nFoul.']] },
  { name: 'win', part: part('fours'), from: 34.745, seconds: 3.5, view: [whole(318), whole(318, 372)], words: [[0, 'Win all three.']] },
  { name: 'places', part: places, from: 12, seconds: 4, view: [whole(268), whole(268)], words: [[0, 'For 2 to 4 friends.\nOr alone.']] },
];
const CARD = 3.5;

class Enough extends Error {}
const [dir = '', ...only] = process.argv.slice(2), installed = '/opt/pw-browsers/chromium', FINE = 3;
if (!dir) throw new Error('Where to? npm run promo -- <folder>');
const ffmpeg = (...args: string[]) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });

async function film(browser: Browser, url: string, shot: Shot): Promise<void> {
  const { page, broken } = await openPart(browser, url, shot.part, FINE), cdp = await page.context().newCDPSession(page);
  const first = Math.round(shot.from * FPS), n = shot.seconds * FPS;
  const make = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', `scale=${WINDOW.w}:${WINDOW.h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '11', '-r', String(FPS), `${dir}/${shot.name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  let at = 0;
  const player = new Player(page, async () => {
    if (broken.length) throw new Error(`${shot.name}: ${broken[0]}`);
    const i = at++ - first;
    if (i < 0) return;
    if (i >= n) throw new Enough();
    const t = i / (n - 1), [a, b] = shot.view, mix = (k: keyof View) => a[k] + (b[k] - a[k]) * t, w = mix('w'), h = (w * WINDOW.h) / WINDOW.w;
    const clip = { x: Math.max(0, Math.min(GAME.w - w, mix('x') - w / 2)), y: Math.max(0, Math.min(GAME.h - h, mix('y') - h / 2)), width: w, height: h, scale: WINDOW.w / (w * FINE) };
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 97, optimizeForSpeed: true, captureBeyondViewport: false, clip });
    if (!make.stdin.write(Buffer.from(data, 'base64'))) await once(make.stdin, 'drain');
  }, shot.part.name.length + (shot.part.seed ?? shot.part.table!.seed)); // the same thumb as in the film
  await page.evaluate(() => (window as never as { filming: { begin(): void } }).filming.begin());
  try { await shot.part.play(player); throw new Error(`${shot.name}: over too soon`); } catch (e) { if (!(e instanceof Enough)) { make.stdin.end(); throw e; } }
  make.stdin.end();
  await once(make, 'close');
  const sound = Buffer.from(await page.evaluate(() => (window as never as { filming: { heard(): Promise<string> } }).filming.heard()), 'base64');
  writeFileSync(`${dir}/${shot.name}.pcm`, sound.subarray(first * 800 * 2, (first + n) * 800 * 2));
  await page.close();
  console.log(shot.name);
}

mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: [`--force-device-scale-factor=${FINE}`], ...(existsSync(installed) ? { executablePath: installed } : {}) });
const queue = only.includes('none') ? [] : SHOTS.filter((s) => !only.length || only.includes(s.name));
if (queue.length) {
  const server = await createServer({ root: fileURLToPath(new URL('../web', import.meta.url)), logLevel: 'error', server: { host: '127.0.0.1' } });
  await server.listen();
  await Promise.all([1, 2, 3].map(async () => { for (let shot; (shot = queue.shift()); ) await film(browser, server.resolvedUrls!.local[0]!, shot); }));
  await server.close();
}
await browser.close();

// ---------- the words and the card, at their own size
const total = SHOTS.reduce((sum, s) => sum + s.seconds, 0), end = total + CARD;
const paper = await chromium.launch(existsSync(installed) ? { executablePath: installed } : {}), page = await paper.newPage({ viewport: { width: 1080, height: 1920 } });
const shoot = async (html: string, file: string, clear = false) => {
  await page.setContent(html);
  await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
  await page.screenshot({ path: `${dir}/${file}`, omitBackground: clear, ...(clear ? { clip: { x: 0, y: 0, width: 1080, height: WINDOW.y - 16 } } : {}) });
};
await shoot(promoBack(), 'back.png');
await shoot(filmCard('scoop.ribeirolabs.games', 'Free, in your browser'), 'card.png');
const said: { words: string; from: number; to: number }[] = [];
let start = 0;
for (const shot of SHOTS) {
  shot.words.forEach(([at, words], i) => {
    const last = said.at(-1), from = start + at, to = start + (shot.words[i + 1]?.[0] ?? shot.seconds);
    if (last?.words === words) last.to = to; else said.push({ words, from, to });
  });
  start += shot.seconds;
}
for (const [i, { words }] of said.entries()) await shoot(promoWords(words), `words-${i}.png`, true);
await paper.close();

// ---------- the sound: the game's own over the beat
const all = new Float32Array(end * 48000), win = SHOTS.slice(0, SHOTS.findIndex((s) => s.name === 'win')).reduce((sum, s) => sum + s.seconds, 0);
let to = 0;
for (const shot of SHOTS) {
  const raw = readFileSync(`${dir}/${shot.name}.pcm`), n = raw.length / 2;
  for (let i = 0; i < n; i++) all[to + i] = (raw.readInt16LE(i * 2) / 32768) * 2.6 * Math.min(1, i / 200, (n - i) / 1500);
  to += shot.seconds * 48000;
}
// It holds its breath before the last scoop.
const music = beat(end, 0.5, [[win - 0.5, win + 1]], total);
const mixed = Buffer.alloc(all.length * 2);
for (let i = 0; i < all.length; i++) mixed.writeInt16LE(Math.round(Math.max(-1, Math.min(1, (all[i]! + music[i]! * 0.55) * 0.5)) * 32767), i * 2);
writeFileSync(`${dir}/promo.pcm`, mixed);

writeFileSync(`${dir}/list.txt`, SHOTS.map((s) => `file '${dir}/${s.name}.mp4'`).join('\n'));
const still = (file: string) => ['-loop', '1', '-framerate', String(FPS), '-t', String(end), '-i', `${dir}/${file}`];
const steps = said.map(({ from, to }, i) => `[v${i}][${i + 2}]overlay=0:'max(0,0.12-(t-${from}))*260':enable='between(t,${from - 0.001},${to - 0.009})'[v${i + 1}]`);
ffmpeg('-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, ...still('back.png'), ...said.flatMap((_, i) => still(`words-${i}.png`)), ...still('card.png'), '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', `${dir}/promo.pcm`,
  '-filter_complex', [`[1][0]overlay=0:${WINDOW.y}:eof_action=pass[v0]`, ...steps, `[v${said.length}][${said.length + 2}]overlay=0:0:enable='gte(t,${total - 0.001})',format=yuv420p[v]`].join(';'),
  '-map', '[v]', '-map', `${said.length + 3}:a`, '-t', String(end), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-maxrate', '14M', '-bufsize', '28M', '-profile:v', 'high', '-level', '4.2', '-r', String(FPS), '-af', 'volume=10dB,alimiter=limit=0.84:attack=2:release=60:level=disabled', '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-movflags', '+faststart', `${dir}/scoop-promo.mp4`);
console.log(said.map((s) => `${s.from.toFixed(1)}  ${s.words.replace('\n', ' ')}`).join('\n'), `\n${total.toFixed(1)}  The card\n${end.toFixed(1)}  End`);
