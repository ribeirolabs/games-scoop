import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from '@playwright/test';
import { DECK, shuffle } from 'poker-hands';
import { createServer } from 'vite';
import { chance } from '../web/src/dev/chance.ts';
import { FPS, Player } from './player.ts';
import { PARTS, type Part } from './parts.ts';
import { filmFrame, GAME } from './picture.ts';

/** `npm run video -- <folder>` films every part. `npm run video -- <folder> foul 20` only that one, and only 20 seconds of it. */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const [out = '', only, seconds] = process.argv.slice(2);
if (!out) throw new Error('Where to? npm run video -- <folder>');
const installed = '/opt/pw-browsers/chromium'; // see apps/e2e/playwright.config.ts
class Enough extends Error {}

function keep(part: Part): Record<string, unknown> {
  const all: Record<string, unknown> = { 'scoop.player': ME, 'scoop.tables': ['K7Q2'], ...part.kept };
  if (part.table) all.video = part.table;
  if (part.solo) {
    const { mode, cards, done, bestHand, bestRun = null } = part.solo, name = (key: string) => (cards === 13 ? key : `${key}.${cards}`), n = mode === 'one' ? 1 : 2;
    const fake = done.map((points, i) => ({ id: `film-${i + 1}`, dealt: [], boards: [], points, bestBefore: bestHand }));
    const boards = Array.from({ length: n }, () => Array(13).fill(null));
    all[name(`scoop.solo.run.${mode}`)] = { version: 1, id: 'film', mode, cards, done: fake, deal: { id: `film-${done.length + 1}`, dealt: shuffle(DECK, chance(part.seed!)).slice(0, n * cards), boards }, bestRunBefore: null, over: false };
    all[name('scoop.solo.records')] = { one: { bestHand: mode === 'one' ? bestHand : null, bestRun }, two: { bestRound: mode === 'two' ? bestHand : null, lastRun: null } };
  }
  return all;
}
const ME = { name: 'You', face: 'you' };

async function film(browser: Browser, url: string, part: Part, frame: string): Promise<void> {
  const page = await browser.newPage({ viewport: { width: GAME.w, height: GAME.h }, deviceScaleFactor: GAME.scale, isMobile: true, hasTouch: true }), broken: string[] = [];
  page.on('pageerror', (e) => broken.push(e.message));
  await page.addInitScript({ path: here('clock.js') });
  await page.addInitScript(([all, seed]) => {
    if (localStorage.length) return;
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, JSON.stringify(value));
    let n = seed;
    crypto.getRandomValues = ((a: Uint32Array) => { for (let i = 0; i < a.length; i++) a[i] = n = (n * 48271) % 2147483647; return a; }) as never;
  }, [keep(part), (part.seed ?? 1) * 99991] as const);
  await page.goto(`${url}#/dev/video`);
  const ready = (test: () => boolean) => page.evaluate(test), tick = () => page.evaluate(() => (window as never as { filming: { step(ms: number, h: object): Promise<void> } }).filming.step(16, { x: 0, y: 0, down: false, seen: 0 }));
  for (let i = 0; !(await ready(() => !!document.querySelector('.home-title'))); i++) { if (i > 200 || broken.length) throw new Error(`${part.name}: ${broken[0] ?? 'nothing there'}`); await tick(); await new Promise((ok) => setTimeout(ok, 50)); }
  // The game waits for its first touch before it makes a sound. A key will do.
  await page.keyboard.press('Shift');
  await page.evaluate(() => document.querySelectorAll('.home-title').forEach((e) => e.classList.add('old')));
  await page.evaluate((to) => { location.hash = to; }, part.at);
  for (let i = 0; !(await ready(() => !document.querySelector('.old') && document.fonts.status === 'loaded' && [...document.images].every((m) => m.complete) && [...document.querySelectorAll('canvas')].every((c) => c.width !== 300))); i++) { if (i > 200 || broken.length) throw new Error(`${part.name}: ${broken[0] ?? 'did not open'}`); await tick(); await new Promise((ok) => setTimeout(ok, 30)); }

  const cdp = await page.context().newCDPSession(page), base = `${out}/${part.name}`, most = seconds ? Number(seconds) * FPS : Infinity;
  const make = spawn('ffmpeg', ['-y', '-v', 'error', '-loop', '1', '-framerate', String(FPS), '-i', frame, '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-filter_complex', `[0][1]overlay=${GAME.x}:${GAME.y}:shortest=1,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-r', String(FPS), `${base}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  let count = 0;
  const player = new Player(page, async () => {
    if (broken.length) throw new Error(`${part.name}: ${broken[0]}`);
    if (++count > most) throw new Enough();
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, optimizeForSpeed: true, captureBeyondViewport: false });
    if (!make.stdin.write(Buffer.from(data, 'base64'))) await once(make.stdin, 'drain');
  }, part.name.length + (part.seed ?? part.table!.seed));
  await page.evaluate(() => (window as never as { filming: { begin(): void } }).filming.begin());
  try { await part.play(player); } catch (e) {
    if (!(e instanceof Enough)) { await page.screenshot({ path: `${base}-broken.png` }); make.stdin.end(); throw e; }
  }
  make.stdin.end();
  await once(make, 'close');
  const sound = Buffer.from(await page.evaluate(() => (window as never as { filming: { heard(): Promise<string> } }).filming.heard()), 'base64');
  writeFileSync(`${base}.pcm`, sound);
  writeFileSync(`${base}.json`, JSON.stringify({ name: part.name, says: part.says, frames: player.frames }));
  await page.close();
  console.log(`${part.name}  ${(player.frames / FPS).toFixed(1)} s`);
}

mkdirSync(out, { recursive: true });
const server = await createServer({ root: here('../web'), logLevel: 'error', server: { host: '127.0.0.1' } });
await server.listen();
// Without the flag, the quick way of taking a picture gives small ones.
const browser = await chromium.launch({ args: [`--force-device-scale-factor=${GAME.scale}`], ...(existsSync(installed) ? { executablePath: installed } : {}) });
try {
  const frame = `${out}/frame.png`, page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.setContent(filmFrame());
  await page.evaluate(() => document.fonts.load('96px Jacquard'));
  await page.screenshot({ path: frame });
  await page.close();
  const queue = PARTS.filter((p) => !only || only === 'all' || only.split(',').includes(p.name)), url = server.resolvedUrls!.local[0]!;
  await Promise.all([1, 2, 3].map(async () => { for (let part; (part = queue.shift()); ) await film(browser, url, part, frame).catch((e: Error) => { process.exitCode = 1; console.error(e.message); }); }));
} finally {
  await browser.close();
  await server.close();
}
