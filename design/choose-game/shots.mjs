/** Takes a picture of every screen: node design/choose-game/shots.mjs <folder> [names]. Also says what does not fit. */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), [out, ...only] = process.argv.slice(2), PORT = 5197;
mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: false, root: here, logLevel: 'error', plugins: [react()], server: { port: PORT, fs: { allow: [join(here, '../..')] } } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
const abc = ['a', 'b', 'c'].flatMap((k) => [1, 2, 3, 4].map((n) => `${k}-${n}`)), mix = [1, 2, 3, 4, 5, 6, 7].map((n) => `mix-${n}`);
const SIZES = [['', 402, 874, [...abc, ...mix]], ['short-', 375, 553, mix], ['side-', 874, 402, mix], ['computer-', 1280, 800, mix]];
await Promise.all(SIZES.map(async ([size, width, height, names]) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.log(size, String(e)));
  for (const name of names) {
    if (only.length && !only.includes(name)) continue;
    await page.goto('about:blank');
    await page.goto(`http://localhost:${PORT}/#${name}`);
    await page.waitForSelector('.app');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    const bad = await page.evaluate(() => [...[...document.querySelectorAll('.sheet, .rise, section, .key, .choice span, .pic')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => `${e.className || e.tagName} ${e.scrollWidth - e.clientWidth} wide, ${e.scrollHeight - e.clientHeight} high`), ...[...document.querySelectorAll('.rise')].filter((e) => e.getBoundingClientRect().top < 4).map(() => 'the sheet is taller than the screen')]);
    if (bad.length) console.log(size + name, bad);
    await page.screenshot({ path: join(out, `${size}${name}.png`) });
  }
}));
await browser.close();
await server.close();
