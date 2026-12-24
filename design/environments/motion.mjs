/** Does each place move, and does Less motion stop it? Looks at the room only, away from the clock and the flame. */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), here = dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
const PARTS = { computer: [1280, 800, [[0.78, 0.02, 0.05, 0.05], [0.86, 0.06, 0.14, 0.2], [0.86, 0.52, 0.14, 0.19], [0, 0.52, 0.15, 0.19]]], phone: [390, 844, [[0.65, 0, 0.35, 0.055]]] };
const lines = await Promise.all(Object.entries(PARTS).flatMap(([size, [width, height, parts]]) => [false, true].map(async (calm) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`file://${join(here, 'dist/index.html')}?bare`); await page.waitForSelector('canvas'); await page.waitForTimeout(800);
  const seen = await page.evaluate(async ([parts, calm]) => {
    look.changeSettings({ lessMotion: calm });
    const s = [...look.stages][0], wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {};
    for (const e of look.ENVS) {
      look.go(e.id); await wait(200);
      const all = new Set();
      for (let k = 0; k < 7; k++) { let h = 0; for (const [x, y, w, t] of parts) { const { width: W, height: H } = s.canvas; for (const v of s.g.getImageData(W * x | 0, H * y | 0, W * w | 0, H * t | 0).data) h = (h * 31 + v) | 0; } all.add(h); await wait(420); }
      out[e.id] = all.size > 1 ? 'moves' : 'still';
    }
    return out;
  }, [parts, calm]);
  return `${size}, ${calm ? 'less motion' : 'full motion'}: ${JSON.stringify(seen)}`;
})));
console.log(lines.join('\n'));
await browser.close();
