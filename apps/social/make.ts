import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';
import { HEIGHT, picture, WIDTH } from './picture.ts';
import { SHOTS, THUMBNAIL, type Shot } from './shots.ts';

/** `npm run social` makes every picture again. `npm run social -- five royal` only those. */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const OUT = here('../../design/social/'), PUBLIC = here('../web/public/social.png');
/** Both the screen and the picture are drawn this much larger, then made small in one go. */
const FINE = 3;
const START = Date.parse('2026-01-01T20:00:00Z');
const installed = '/opt/pw-browsers/chromium'; // see apps/e2e/playwright.config.ts

/** The real screen at the moment. The clock and chance are ours, so it is the same every time. */
async function screen(browser: Browser, url: string, shot: Shot): Promise<Buffer> {
  const context = await browser.newContext({ viewport: { width: shot.screen[0], height: shot.screen[1] }, deviceScaleFactor: FINE });
  const page = await context.newPage(), broken: string[] = [];
  page.on('pageerror', (e) => broken.push(e.message));
  await page.addInitScript((settings) => {
    // Every level reached, so every look is there to pick.
    localStorage.setItem('scoop.xp', JSON.stringify({ version: 1, hands: { a: 9000, b: 9000 }, told: 99, toldRooms: 99 }));
    localStorage.setItem('scoop.settings', JSON.stringify(settings));
    let seed = 7;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }, shot.settings ?? {});
  // Pictures wait until the page stands, so the first frame always comes at the same moment.
  let open = () => {};
  const gate = new Promise<void>((ok) => { open = ok; });
  await page.route('**/*', async (route) => { if (route.request().resourceType() === 'image') await gate; await route.continue(); });
  await page.clock.install({ time: START });
  await page.clock.pauseAt(START + 1000);
  if (!shot.at.startsWith('#/dev/')) open(); // nothing moves there
  await page.goto(url + shot.at);
  await page.waitForLoadState('networkidle'); // all the code is there, so it begins with the first step of the clock
  const until = async (there: () => boolean, step: () => Promise<void> = async () => {}) => {
    for (let i = 0; !(await page.evaluate(there)); i++) {
      if (broken.length || i > 300) throw new Error(`${shot.name}: ${broken[0] ?? 'nothing on the screen'}`);
      await step();
      await new Promise((ok) => setTimeout(ok, 50));
    }
  };
  await until(() => !!document.querySelector('canvas, .settings'), () => page.clock.runFor(48)); // whole frames, so they always fall on the same moments
  open();
  // A canvas gets its size once the pictures and letters are there.
  await until(() => document.fonts.status === 'loaded' && [...document.images].every((i) => i.complete) && [...document.querySelectorAll('canvas')].every((c) => c.width !== 300));
  const wait = async (ms: number) => {
    await page.clock.runFor(ms);
    // React draws in its own time. Let it finish.
    await page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise((ok) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = ok; port2.postMessage(0); }); });
  };
  const said = async (words: RegExp) => {
    for (let i = 0; !words.test(await page.getByRole('status').first().innerText()); i++) {
      if (i > 600) throw new Error(`${shot.name}: never said ${words}`);
      await wait(48);
    }
  };
  await shot.play(page, wait, said);
  if (broken.length) throw new Error(`${shot.name}: ${broken[0]}`);
  const taken = await page.screenshot();
  await context.close();
  return taken;
}

async function make(browser: Browser, url: string, shot: Shot): Promise<void> {
  const taken = await screen(browser, url, shot);
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: FINE });
  await page.setContent(picture(shot, taken));
  await page.evaluate(() => Promise.all([document.fonts.load('240px Jacquard'), ...[...document.images].map((i) => i.decode())]));
  const large = await page.screenshot();
  await page.close();
  const png = await sharp(large).resize(WIDTH, HEIGHT, { kernel: 'lanczos3' }).png({ palette: true, colours: 256, dither: 0.6, effort: 10, compressionLevel: 9 }).toBuffer();
  const file = shot.name === THUMBNAIL ? PUBLIC : `${OUT}${shot.name}.png`;
  writeFileSync(file, png);
  console.log(`${file.slice(here('../../').length)}  ${Math.round(statSync(file).size / 1000)} KB`);
}

const wanted = process.argv.slice(2), todo = wanted.length ? SHOTS.filter((s) => wanted.includes(s.name)) : SHOTS;
mkdirSync(OUT, { recursive: true });
const server = await createServer({ root: here('../web'), logLevel: 'error', server: { host: '127.0.0.1' } });
await server.listen();
const browser = await chromium.launch(existsSync(installed) ? { executablePath: installed } : {});
try {
  const queue = [...todo], url = server.resolvedUrls!.local[0]!;
  // Four at a time.
  await Promise.all(Array.from({ length: 4 }, async () => { for (let shot; (shot = queue.shift()); ) await make(browser, url, shot); }));
} finally {
  await browser.close();
  await server.close();
}
