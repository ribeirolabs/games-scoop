/** Puts the pictures from shots.mjs together, for choosing: node design/choose-game/boards.mjs <folder with the pictures>. Writes a.png, b.png, c.png, mix.png and mix-sizes.png here. */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const need = createRequire(import.meta.url), { chromium } = need('playwright'), dir = resolve(process.argv[2]), here = dirname(fileURLToPath(import.meta.url));
const font = `@font-face{font-family:'jersey';src:url(data:font/woff2;base64,${readFileSync(need.resolve('@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2'), 'base64')})}`;
const css = `${font}*{box-sizing:border-box}body{margin:0;width:1800px;padding:48px;background:#3b2b4e;color:#f6ead0;font:40px/1.15 'jersey'}h1{font-size:84px;line-height:1;font-weight:400;margin:0}p{margin:12px 0 0}
.row{display:flex;gap:32px;margin-top:40px}figure{margin:0;width:402px}figcaption{margin-bottom:16px;display:flex;align-items:flex-end;color:#ffd070}img{display:block;width:402px}`;
const BOARDS = {
  a: ['A. Three games', 'Pick a game. It has a page of its own, with only what it asks.', ['1. Pick a game', '2. One hand', '2. Open face', 'With an open run']],
  b: ['B. It opens in place', 'One page. The game you tap opens, the others close. It comes back open on the last one.', ['1. The first time', '2. One hand', '2. Open face', 'With an open run']],
  c: ['C. Closed or open', 'Two games. The rest comes up from below. Two hands is a choice in closed face.', ['1. Closed or open', '2. Closed face', '2. Open face', 'With an open run']],
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
for (const [k, [name, say, steps]] of Object.entries(BOARDS)) {
  const file = join(dir, `board-${k}.html`), tab = await browser.newPage({ viewport: { width: 1800, height: 800 }, deviceScaleFactor: 2 });
  writeFileSync(file, `<!DOCTYPE html><meta charset="utf-8"><style>${css}</style><h1>${name}</h1><p>${say}</p><div class="row">${steps.map((s, i) => `<figure><figcaption>${s}</figcaption><img src="${k}-${i + 1}.png"></figure>`).join('')}</div>`);
  await tab.goto(`file://${file}`);
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: join(here, `${k}.png`), fullPage: true });
  await tab.close();
}
const pic = (name, say, w) => `<figure style="width:${w}px"><figcaption>${say}</figcaption><img src="${name}.png" style="width:${w}px"></figure>`;
const row = (all, w) => `<div class="row">${all.map(([name, say]) => pic(name, say, w)).join('')}</div>`;
const MIX = {
  mix: [1800, `<h1>A and C, mixed</h1><p>The three games of A. What a game asks comes up from below, as in C.</p>${row([['mix-1', '1. Pick a game'], ['mix-2', '2. One hand'], ['mix-3', '2. Two hands'], ['mix-4', '2. Open face']], 402)}
    <h2>With open runs</h2><div class="row">${pic('mix-5', 'Gold says what is open', 402)}${pic('mix-6', '17 is open: Carry on', 402)}${pic('mix-7', 'Tap 15: Start a run', 402)}<p class="note">The small square is on the keys that lead to an open run.<br><br>The big button on the first page is the game you played last.</p></div>`],
  'mix-sizes': [1876, `<h1>The other sizes</h1><h2>Small phone</h2>${row([['short-mix-5', '1. Pick a game'], ['short-mix-6', '2. One hand'], ['short-mix-3', '2. Two hands'], ['short-mix-4', '2. Open face']], 375)}
    <h2>Phone on its side</h2>${row([['side-mix-5', '1. Pick a game'], ['side-mix-6', '2. One hand']], 874)}<h2>Computer: a panel in the middle</h2>${row([['computer-mix-5', '1. Pick a game'], ['computer-mix-6', '2. One hand']], 874)}`],
};
for (const [k, [width, body]] of Object.entries(MIX)) {
  const file = join(dir, `board-${k}.html`), tab = await browser.newPage({ viewport: { width, height: 800 }, deviceScaleFactor: 2 });
  writeFileSync(file, `<!DOCTYPE html><meta charset="utf-8"><style>${css}body{width:${width}px}h2{font-size:60px;line-height:1;font-weight:400;margin:64px 0 0}h2+.row{margin-top:24px}.note{flex:1;margin:62px 0 0}</style>${body}`);
  await tab.goto(`file://${file}`);
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: join(here, `${k}.png`), fullPage: true });
  await tab.close();
}
await browser.close();
