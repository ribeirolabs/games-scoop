/** Puts the pictures from shots.mjs together, for choosing: node design/settings-menu/boards.mjs <folder with the pictures> */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
const need = createRequire(import.meta.url), { chromium } = need('playwright'), dir = resolve(process.argv[2]);
const font = (name) => `@font-face{font-family:'${name}';src:url(data:font/woff2;base64,${readFileSync(need.resolve(`@fontsource/${name}/files/${name}-latin-400-normal.woff2`), 'base64')})}`;
const pic = (name, say, w = 393) => `<figure style="width:${w}px"><img src="${name}.png" style="width:${w}px"><figcaption>${say}</figcaption></figure>`;
const count = (back, place) => `<dl><div><dt>Change the card back</dt><dd>${back}</dd></div><div><dt>Change the place</dt><dd>${place}</dd></div></dl>`;
const page = (body, w) => `<!DOCTYPE html><meta charset="utf-8"><style>${font('jersey-10')}
*{box-sizing:border-box}body{margin:0;width:${w}px;padding:48px;background:#3b2b4e;color:#f6ead0;font:28px/1.2 'jersey-10'}h1,h2{font-size:64px;line-height:1;font-weight:400;margin:0}h2{font-size:48px}p{margin:8px 0;max-width:1500px}
.row{display:flex;gap:32px;align-items:flex-start;margin-top:32px}figure{margin:0;flex:none}figure img{display:block;outline:4px solid #17101f}figcaption{margin-top:12px;color:#e3d6ea}
.good{color:#ffd070}.cost{color:#ff9a7a}dl{margin:16px 0 0}dl div{display:flex;justify-content:space-between;border-top:2px solid #6a5080;padding:6px 0}dt{color:#e3d6ea}dd{margin:0;color:#ffd070}
.col{flex:none}.top{height:330px}.long{position:relative}.fold{position:absolute;left:0;right:0;border-top:4px dashed #ffd070;color:#ffd070;background:#17101fcc;padding:2px 8px;font-size:22px}</style>${body}`;
const words = {
  A: ['A. Tabs', 'Four tabs. Settings opens on Cards; your portrait on Home opens You.', 'Good: everything in one place, one tap from anything else.', 'Cost: four tabs is the most a phone fits. Language goes under You.'],
  B: ['B. A short list', 'Settings is a list that says what is set now. Each line opens a page.', 'Good: the calmest, and there is always room for another line, such as language.', 'Cost: one tap more each time, and back again to change something else.'],
  C: ['C. Looks on its own', 'Card backs and places leave Settings for a page of their own, with a table that shows your choice.', 'Good: the fewest taps, and you see back and place together before you play.', 'Cost: a third small link on Home, so long names get cut there. Smaller pictures to tap.'],
};
const head = (k) => `<h1>${words[k][0]}</h1><p>${words[k][1]}</p><p class="good">${words[k][2]}</p><p class="cost">${words[k][3]}</p>`;
const col = (k, w, counts, pics) => `<div class="col" style="width:${w}px"><div class="top"><h2>${k === 'now' ? 'Today' : words[k][0]}</h2><p>${k === 'now' ? 'One long page. Below the dashed line you scroll.' : words[k][1]}</p>${counts}</div><div style="display:flex;gap:16px">${pics}</div></div>`;
const T = 340;
const BOARDS = {
  'side-by-side': [page(`<div class="row" style="gap:56px;margin:0">${[
    col('now', T + 135, count('2 taps, 710px scroll', '2 taps, 1097px scroll'), pic('phone-today', 'Settings', T) + `<figure class="long"><img src="phone-today-all.png" style="width:119px"><div class="fold" style="top:${793 * 119 / 393}px"></div><figcaption>All of it</figcaption></figure>`),
    col('A', T, count('2 taps', '3 taps'), pic('phone-a-cards', 'Settings', T)),
    col('B', T * 2 + 16, count('3 taps', '3 taps'), pic('phone-b-list', 'Settings', T) + pic('phone-b-cards', 'then Cards', T)),
    col('C', T * 2 + 16, count('2 taps', '2 taps'), pic('phone-c-home', 'Looks is on Home', T) + pic('phone-c-looks', 'Looks', T)),
  ].join('')}</div><p>Counted from Home on a phone of 393 by 793, to Carp pond and Night train. A, B and C need no scrolling.</p>`, 96 + T * 6 + 135 + 32 + 56 * 3)],
  a: [page(head('A') + `<div class="row">${pic('phone-a-cards', 'Cards')}${pic('phone-a-places', 'Places')}${pic('phone-a-sound', 'Sound')}${pic('phone-a-you', 'You')}</div><div class="row">${pic('phone-a-game', 'During a game: no level, only what is open')}${pic('computer-a-cards', 'On a computer', 1243)}</div>`, 1764)],
  b: [page(head('B') + `<div class="row">${pic('phone-b-list', 'Settings')}${pic('phone-b-cards', 'Cards')}${pic('phone-b-place', 'Place')}${pic('phone-b-you', 'You')}</div><div class="row">${pic('phone-b-game', 'During a game: no level, nothing about you')}${pic('computer-b-cards', 'On a computer the list stays beside the page', 1243)}</div>`, 1764)],
  c: [page(head('C') + `<div class="row">${pic('phone-c-home', 'Home, with Looks')}${pic('phone-c-looks', 'Looks')}${pic('phone-c-settings', 'Settings, all on one screen')}${pic('phone-c-game', 'Looks during a game: no level')}</div><div class="row">${pic('phone-c-menu', 'The menu during a game')}${pic('computer-c-looks', 'Looks on a computer', 1243)}</div>`, 1764)],
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
for (const [name, [html]] of Object.entries(BOARDS)) {
  const file = join(dir, `board-${name}.html`), tab = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: name === 'side-by-side' ? 1.25 : 1 });
  writeFileSync(file, html);
  await tab.goto(`file://${file}`);
  const [width, height] = await tab.evaluate(() => [document.body.offsetWidth, document.body.offsetHeight]);
  await tab.setViewportSize({ width, height });
  await tab.screenshot({ path: join(dir, `scoop-settings-${name}.png`) });
  await tab.close();
}
await browser.close();
