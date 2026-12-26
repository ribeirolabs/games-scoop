/** Draws the pictures: node design/sleeve/shots.mjs <folder with the cards from cards.py>. Needs the game's dev server; URL sets its address. */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), art = process.argv[2], URL_ = process.env.URL ?? 'http://localhost:5205/';
const pic = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
const card = (n, w, more = '') => `<img src="${pic(join(art, `${n}.png`))}" style="width:${w}px;height:${(w * 62) / 42}px;image-rendering:pixelated;display:block;${more}">`;
const css = `.ov{position:fixed;inset:0;z-index:99;pointer-events:none;font:20px/1.1 'Jersey 10'} .ov *{box-sizing:border-box}
.ov .p{position:absolute;margin:0} .q{color:#cdb9d8} .g{color:#ffd070}
.pan{position:absolute;background:#20302c;box-shadow:4px 0 #a35a2a,-4px 0 #a35a2a,0 -4px #a35a2a,0 4px #5a2c1c}
.k{position:absolute;display:flex;align-items:center;justify-content:center;background:#3a2c4a;box-shadow:0 4px #241a30;font-size:20px} .k.gold{background:#f2b63c;color:#1c1226;box-shadow:0 4px #a8661f;font-size:24px} .k.off{color:#8d7aa0;background:#2a1f38}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' }), S = [];
const at = (x, y, h) => `<div style="position:absolute;left:${x}px;top:${y}px">${h}</div>`;
const p = (x, y, t, more = '') => `<p class="p" style="left:${x}px;top:${y}px;${more}">${t}</p>`;
const k = (x, y, w, h, t, c = '') => `<div class="k ${c}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${t}</div>`;
const pan = (y, h, inner) => `<div class="pan" style="left:20px;top:${y}px;width:353px;height:${h}px">${inner}</div>`;
const sleeve = at(6, 84, card('look', 54, 'transform:rotate(-7deg)')) + at(24, 92, card('change', 54, 'transform:rotate(5deg)'));
const next = `<div style="position:absolute;left:276px;top:538px;width:110px;height:22px;background:#17101f"></div>` + p(262, 540, 'Next card at 45', 'color:#cdb9d8;width:115px;text-align:right');
const row = (y, n, name, what, key, off) => at(16, y, card(n, 66)) + p(98, y + 4, name, 'font-size:26px') + p(98, y + 32, what, 'width:160px;line-height:21px;color:#cdb9d8') + k(276, y + 26, 92, 46, key, off ? 'off' : 'gold');
const TABLE = 'dev/table?others=0&state=play&bare=1&cards=15';
const SCREENS = [
  ['The run passes a mark', 'Three cards, face down. Pick one.', 'dev/solo/plain', () => pan(370, 142, p(0, 8, 'Past 20. Pick one', 'width:353px;text-align:center;font-size:24px') + [70, 146, 222].map((x) => at(x, 40, card('back', 60))).join('')) + next],
  ['They turn over', 'One of the three is always blank.', 'dev/solo/plain', () => pan(370, 142, at(16, 14, card('change', 76)) + p(106, 14, 'Small change', 'font-size:26px;color:#ffd070') + p(106, 44, 'Swap up to 3 cards,<br>before you set a hand', 'line-height:21px') + at(272, 82, card('blank', 32, 'opacity:.6')) + at(312, 82, card('loose', 32, 'opacity:.6')) + p(106, 104, 'You left these', 'color:#a9c4b4')) + next],
  ['Next hand', 'They wait beside the top row.', TABLE, () => sleeve],
  ['Tap them', 'What each does. Each works once.', TABLE, () => `<div style="position:absolute;inset:0;background:rgba(23,16,31,.6)"></div>${sleeve}<div style="position:absolute;left:0;right:0;top:432px;bottom:0;background:#2a1f38;box-shadow:0 -4px #5b4478">${p(16, 14, 'Up your sleeve', "font:36px/1 'Jacquard 24'")}${row(66, 'change', 'Small change', 'Swap up to 3 cards, before you set', 'Play')}${row(180, 'look', 'Second look', 'Arrange the same cards again', 'After', 1)}${k(16, 298, 361, 46, 'Close')}</div>`],
  ['Small change', 'Tap up to 3 cards, then swap.', TABLE, () => `<div style="position:absolute;left:0;right:0;top:709px;bottom:0;background:#17101f"></div>${at(12, 84, card('change', 66))}${p(0, 711, 'Pick up to 3 cards to swap', 'width:393px;text-align:center;color:#ffd070')}${k(12, 735, 128, 48, 'Keep them')}${k(148, 735, 232, 48, 'Swap 2', 'gold')}`, true],
  ['After a foul', 'Benefit of the doubt: try again.', 'dev/solo/foul', () => pan(370, 142, at(16, 14, card('doubt', 76)) + p(106, 14, 'Benefit of the doubt', 'font-size:26px') + p(106, 42, 'Arrange the same cards again', 'color:#a9c4b4') + k(106, 78, 230, 46, 'Try again', 'gold'))],
];
await Promise.all(SCREENS.map(async ([title, line, hash, ov, picks], i) => {
  const page = await browser.newPage({ viewport: { width: 393, height: 793 }, deviceScaleFactor: 2 });
  await page.goto(`${URL_}#/${hash}`);
  await page.waitForTimeout(hash === TABLE ? 5000 : 11000);
  if (picks) for (const x of [298, 350]) { await page.mouse.click(x, 530); await page.waitForTimeout(700); }
  await page.evaluate(([c, h]) => { document.head.insertAdjacentHTML('beforeend', `<style>${c}</style>`); document.body.insertAdjacentHTML('beforeend', `<div class="ov">${h}</div>`); }, [css, ov()]);
  await page.waitForTimeout(300);
  S[i] = { title, line, src: `data:image/png;base64,${(await page.screenshot()).toString('base64')}` };
}));
const CARDS = [['doubt', 'Benefit of the doubt', 'After a foul, arrange the same cards again', 'Common'], ['loose', 'Loose card', 'Swap 1 card', 'Common'], ['change', 'Small change', 'Swap up to 3 cards', 'Medium'], ['more', 'Two more', 'The next hand has 2 more cards to choose from', 'Medium'], ['look', 'Second look', 'After any result, arrange the same cards again', 'Rare'], ['sweep', 'Clean sweep', 'Swap up to 5 cards', 'Rare'], ['double', 'Double or nothing', 'Play it first. The hand counts double, a foul costs 10', 'Rare']];
const board = async (file, width, body) => {
  const page = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: 1.5 });
  await page.goto(`${URL_}#/dev/table?bare=1`); await page.waitForTimeout(1200);
  await page.evaluate((h) => { document.documentElement.style.height = document.body.style.height = 'auto'; document.body.style.overflow = 'visible'; document.body.innerHTML = h; }, `<div style="padding:40px;font:26px/1.15 'Jersey 10'">${body}</div>`);
  await page.waitForTimeout(500); await page.screenshot({ path: join(here, file), fullPage: true });
};
const h1 = (t) => `<h1 style="font:56px/1 'Jacquard 24';margin:0 0 28px">${t}</h1>`;
await board('cards.png', 1340, h1('Up your sleeve') + `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:36px 24px">${CARDS.map(([n, a, b, c]) => `<div>${card(n, 168)}<p style="font-size:32px;margin-top:14px">${a}</p><p style="color:#cdb9d8;margin:4px 0">${b}</p><p style="color:#ffd070">${c}</p></div>`).join('')}<div>${card('back', 168)}<p style="font-size:32px;margin-top:14px">The back</p><p style="color:#cdb9d8;margin:4px 0">All of them look like this until you turn one</p></div></div>`);
await board('screens.png', 1330, h1('In a run') + `<div style="display:grid;grid-template-columns:repeat(3,393px);gap:44px 35px">${S.map((s, i) => `<div><p style="font-size:32px">${i + 1}. ${s.title}</p><p style="color:#cdb9d8;margin:4px 0 14px">${s.line}</p><img src="${s.src}" style="width:393px;display:block"></div>`).join('')}</div>`);
await browser.close();
