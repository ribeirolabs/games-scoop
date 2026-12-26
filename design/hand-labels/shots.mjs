/** Pictures: node shots.mjs <folder> [option,option] [size,size] [who,who] [place,place] [cards] [words]. Also checks for errors and outside requests. */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), [out, ...rest] = process.argv.slice(2), [options, sizes, whos, places, cards, words] = rest.map((s) => (s && s !== '-' ? s.split(',') : null));
const SIZES = { '393x793': [393, 793], '360x640': [360, 640], '375x553': [375, 553], '820x1180': [820, 1180], '844x390': [844, 390], '1024x768': [1024, 768], '1280x800': [1280, 800], '1920x1080': [1920, 1080] };
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' }), errors = [];
const jobs = (sizes ?? Object.keys(SIZES)).flatMap((size) => (whos ?? ['friends', 'alone', 'two']).map((who) => [size, who]));
await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await take(...j); }));
async function take(size, who) {
  const [width, height] = SIZES[size], page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(process.env.DPR ?? 1), hasTouch: width < 900 });
  page.on('pageerror', (e) => errors.push(`${size}: ${e}`)); page.on('console', (m) => m.type() === 'error' && errors.push(`${size}: ${m.text()}`));
  page.on('request', (r) => /^https?:/.test(r.url()) && errors.push(`${size}: asked for ${r.url()}`));
  await page.goto(`file://${join(here, 'dist/index.html')}?bare&who=${who}&cards=${cards?.[0] ?? 'long'}&words=${words?.[0] ?? 'short'}`);
  await page.waitForFunction(() => [...look.stages].some((s) => s.scene?.at)); await page.waitForTimeout(500);
  for (const option of options ?? ['none', 'a', 'b', 'c']) for (const place of places ?? ['back-room']) {
    await page.evaluate(([o, r]) => { look.setOption(o); look.changeSettings({ room: r }); }, [option, place]);
    await page.waitForTimeout(700);
    const s = await page.evaluate(() => { const [t] = look.stages, a = t.scene.at; return [a.boardScale, a.handScale, a.hand.rowPitch, t.scene.pixels()].map((v) => v.toFixed(3)).join(' '); });
    if (place === (places?.[0] ?? 'back-room')) console.log(size, who, option, 'card, hand, pitch, px:', s);
    await page.screenshot({ path: join(out, `${size}-${who}-${option}-${place}.png`) });
  }
  await page.close();
}
await browser.close();
console.log(errors.length ? [...new Set(errors)].join('\n') : 'no errors');
