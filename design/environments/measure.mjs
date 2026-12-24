/** Contrast from the painted pixels, and drawing time on a slowed-down phone. Writes src/numbers.js, which the notes show: build again after. */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), here = dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
const open = async (state) => { const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true }); await page.goto(`file://${join(here, 'dist/index.html')}?bare&state=${state}`); await page.waitForSelector('canvas'); await page.waitForTimeout(800); return page; };
const page = await open('arrange');
const colours = await page.evaluate(() => {
  const { ENVS, surfaceOf, contrast } = look, out = {};
  const against = { card: '#f6ead0', label: null, gold: '#ffd070', coral: '#ff9a7a', lilac: '#cdb9d8' };
  for (const e of ENVS) {
    const seen = new Set();
    if (e.surface) for (const [w, h, kind] of [[214, 122, 'wide'], [130, 240, 'tall'], [172, 200, 'tall']]) { const p = surfaceOf(e, w, h, kind), d = p.g.getImageData(0, 0, w, h).data; for (let y = 11; y < h - 12; y++) for (let x = kind === 'wide' ? 24 : 0; x < w - (kind === 'wide' ? 24 : 0); x++) { const i = (y * w + x) * 4; seen.add(`${d[i]},${d[i + 1]},${d[i + 2]}`); } }
    else for (const c of [e.tone.base, '#6d2540']) seen.add([1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join());
    const px = [...seen].map((s) => s.split(',').map(Number)), row = {};
    for (const [k, c] of Object.entries(against)) { const v = px.map((q) => contrast(c ?? e.tone.label, q)); row[k] = [Math.min(...v), Math.max(...v)].map((n) => +n.toFixed(1)); }
    row.spot = +contrast('#f6ead0', e.tone.spot).toFixed(1); row.status = +contrast('#cdb9d8', e.front).toFixed(1); row.tray = +contrast('#cdb9d8', e.tray).toFixed(1);
    out[e.id] = row;
  }
  out.suits = Object.fromEntries([['spades', '#2a2036'], ['hearts', '#c42f3a'], ['diamonds', '#2562b8'], ['clubs', '#1f7a4a']].map(([k, c]) => [k, +contrast(c, '#f6ead0').toFixed(1)]));
  return out;
});
for (const [k, v] of Object.entries(colours)) console.log(k.padEnd(16), JSON.stringify(v));
async function time(page) {
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const out = {};
  for (const id of await page.evaluate(() => look.ENVS.map((e) => e.id))) out[id] = await page.evaluate(async (id) => {
    look.go(id); await new Promise((r) => setTimeout(r, 500));
    Object.assign(look.cost, { ms: 0, n: 0, whole: 0, frames: 0 }); const a = performance.now(); await new Promise((r) => setTimeout(r, 1800));
    const c = look.cost; return `ours ${(c.ms / Math.max(1, c.n)).toFixed(2)} ms, whole scene ${(c.whole / c.frames).toFixed(2)} ms, ${Math.round(c.frames / (performance.now() - a) * 1000)} a second`;
  }, id);
  return out;
}
console.log('phone, 4 times slower, arranging', await time(page));
const src = readFileSync(join(here, 'src/envs.js'), 'utf8').split(/\n\/\/ -{10} /).slice(1), ids = Object.keys(colours);
src.slice(0, 8).forEach((part, i) => Object.assign(colours[ids[i]], { lines: part.trimEnd().split('\n').length, kb: +(gzipSync(part).length / 1024).toFixed(1) }));
console.log(ids.slice(0, 8).map((id) => `${id} ${colours[id].lines} lines ${colours[id].kb} KB gzipped`).join('\n'));
writeFileSync(join(here, 'src/numbers.js'), `/** Written by measure.mjs. */\nexport const NUMBERS = ${JSON.stringify(colours, null, 1)};\n`);
await browser.close();
