/** Pictures of every place, state and size: node shots.mjs <folder> [place,place] [size,size] [state,state] */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), [out, places, sizes, states] = process.argv.slice(2), pick = (s) => s && s !== '-' ? s.split(',') : null;
const SIZES = { '390x844': [390, 844, 2], '360x640': [360, 640, 2], '844x390': [844, 390, 2], '820x1180': [820, 1180, 1], '1280x800': [1280, 800, 1] };
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' }), errors = [];
await Promise.all((pick(sizes) ?? Object.keys(SIZES)).flatMap((size) => (pick(states) ?? ['arrange', 'wait', 'show']).map((state) => take(size, state))));
async function take(size, state) {
  const [width, height, deviceScaleFactor] = SIZES[size], page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor, hasTouch: width < 900 });
  page.on('pageerror', (e) => errors.push(`${size}: ${e}`)); page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
  page.on('request', (r) => /^https?:/.test(r.url()) && errors.push(`${size}: asked for ${r.url()}`));
  {
    await page.goto(`file://${join(here, 'dist/index.html')}?bare&state=${state}`);
    await page.waitForSelector('canvas', { timeout: 8000 }); await page.waitForTimeout(state === 'show' ? 5200 : 900);
    for (const id of pick(places) ?? await page.evaluate(() => look.ENVS.map((e) => e.id))) {
      await page.evaluate((i) => look.go(i), id); await page.waitForTimeout(120);
      await page.screenshot({ path: join(out, `${id}-${state}-${size}.png`) });
    }
  }
  await page.close();
}
await browser.close();
console.log(errors.length ? errors.join('\n') : 'no errors');
