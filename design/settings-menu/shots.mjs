/** Takes a picture of every screen: node design/settings-menu/shots.mjs <folder>. Also says what does not fit on one phone screen. */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), out = process.argv[2], PORT = 5198;
mkdirSync(out, { recursive: true });
// With an address, so that the player code shows. Nothing is sent.
process.env.VITE_SERVER_URL = '/';
const server = await createServer({ configFile: false, root: here, logLevel: 'error', plugins: [react()], server: { port: PORT, fs: { allow: [join(here, '../..')] } } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
const kept = { 'scoop.xp': { version: 1, hands: { sample: 2700 }, told: 8, toldRooms: 8 }, 'scoop.player': { name: 'Bia', face: 'bia' }, 'scoop.settings': { back: 'koi', room: 'night-train', lessMotion: false } };
const PHONE = 'today today-home today-game a-cards a-places a-sound a-you a-game b-list b-cards b-place b-you b-game c-home c-looks c-settings c-game c-menu'.split(' '), WIDE = 'today a-cards b-cards c-home c-looks c-settings'.split(' ');
for (const [size, width, height, names] of [['phone', 393, 793, PHONE], ['computer', 1280, 800, WIDE]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.log(size, String(e)));
  await page.addInitScript((all) => { if (location.protocol === 'http:') for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v)); }, kept);
  for (const name of names) {
    await page.goto('about:blank');
    await page.goto(`http://localhost:${PORT}/#${name}`);
    await page.waitForTimeout(700);
    const over = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('.sheet, dialog')].map((e) => e.scrollHeight - e.clientHeight)));
    if (name.startsWith('today') && size === 'phone') console.log(name, await page.evaluate(() => {
      // How far to scroll until the chosen back, the last back and the chosen place are all in sight.
      const box = document.querySelector('.sheet, dialog'), end = box && box.getBoundingClientRect().top + box.clientHeight;
      return [...document.querySelectorAll('.backs label')].filter((l) => l.querySelector('input:enabled')).map((l) => `${l.textContent} ${Math.max(0, Math.round(l.getBoundingClientRect().bottom - end))}`).join(', ');
    }));
    if (over) console.log(`${size} ${name}: ${over}px below the screen`);
    await page.screenshot({ path: join(out, `${size}-${name}.png`) });
    if (name === 'today') { await page.setViewportSize({ width, height: height + over }); await page.waitForTimeout(300); await page.screenshot({ path: join(out, `${size}-today-all.png`) }); await page.setViewportSize({ width, height }); }
  }
  await page.close();
}
await browser.close();
await server.close();
