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
const all = ['a', 'b', 'c'].flatMap((k) => [1, 2, 3, 4].map((n) => `${k}-${n}`)).filter((n) => !only.length || only.includes(n));
const page = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log(String(e)));
for (const name of all) {
  await page.goto('about:blank');
  await page.goto(`http://localhost:${PORT}/#${name}`);
  await page.waitForSelector('.app');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const bad = await page.evaluate(() => [...document.querySelectorAll('.sheet, .rise, section, .key, .choice span, .pic')].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => `${e.className || e.tagName} ${e.scrollWidth - e.clientWidth} wide, ${e.scrollHeight - e.clientHeight} high`));
  if (bad.length) console.log(name, bad);
  await page.screenshot({ path: join(out, `${name}.png`) });
}
await browser.close();
await server.close();
