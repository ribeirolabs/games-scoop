/** Three other ways to win, hold and play a special card: node design/sleeve/options.mjs <folder from cards.py>. Needs the game's dev server. */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), art = process.argv[2], URL_ = process.env.URL ?? 'http://localhost:5205/';
const src = (n) => `data:image/png;base64,${readFileSync(join(art, `${n}.png`)).toString('base64')}`;
const card = (n, x, y, w, turn = 0, more = '') => `<img src="${src(n)}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${(w * 62) / 42}px;image-rendering:pixelated;transform:rotate(${turn}deg);${more}">`;
/** Only the drawing of a card, in a square key. */
const icon = (n, x, y, s, rim = '#cdb9d8') => `<div style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:#24382f;box-shadow:4px 0 ${rim},-4px 0 ${rim},0 -4px ${rim},0 4px ${rim},0 9px rgba(18,8,20,.45);overflow:hidden"><img src="${src(n)}" style="position:absolute;width:${s * 1.24}px;left:${-s * 0.12}px;top:${-s * 0.36}px;image-rendering:pixelated"></div>`;
const p = (x, y, w, t, more = '') => `<p style="position:absolute;margin:0;left:${x}px;top:${y}px;width:${w}px;text-align:center;${more}">${t}</p>`;
const key = (x, y, w, h, t, gold) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;background:${gold ? '#f2b63c' : '#3a2c4a'};color:${gold ? '#1c1226' : '#f6ead0'};box-shadow:0 4px ${gold ? '#a8661f' : '#241a30'};font-size:${gold ? 26 : 20}px">${t}</div>`;
const dim = (a = 0.62, to = 793) => `<div style="position:absolute;inset:0 0 auto;height:${to}px;background:rgba(23,16,31,${a})"></div>`;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Square sparks flying out, as when points land. */
const sparks = (x, y, from, to, n) => Array.from({ length: n }, () => { const a = rnd() * 6.283, d = from + rnd() * (to - from), s = [4, 4, 6, 8][Math.floor(rnd() * 4)]; return `<i style="position:absolute;left:${Math.round(x + Math.cos(a) * d)}px;top:${Math.round(y + Math.sin(a) * d)}px;width:${s}px;height:${s}px;background:${['#ffd070', '#f2b63c', '#f6ead0', '#ff9a7a'][Math.floor(rnd() * 4)]}"></i>`; }).join('');
const rays = (x, y, r, alpha = 0.2) => `<svg style="position:absolute;left:0;top:0" width="393" height="793" shape-rendering="crispEdges">${Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 6.283, b = a + 0.2; return `<polygon fill="#ffd070" opacity="${alpha}" points="${x},${y} ${x + Math.cos(a) * r},${y + Math.sin(a) * r} ${x + Math.cos(b) * r},${y + Math.sin(b) * r}"/>`; }).join('')}</svg>`;
const streak = (x, y, w, h, turn) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;transform:rotate(${turn}deg);background:linear-gradient(rgba(255,208,112,0),rgba(255,208,112,.5))"></div>`;
const bar = (left, right, line) => `<div style="position:absolute;inset:709px 0 0;background:#17101f"></div>${p(0, 711, 393, line, 'color:#ffd070')}${key(12, 735, 128, 48, left)}${key(148, 735, 232, 48, right, true)}`;
/** The run's points, on the wooden edge of the table. */
const meter = (fill, note) => `<div style="position:absolute;left:0;top:50px;width:393px;height:14px;background:#5a2c1c"><div style="position:absolute;left:0;top:3px;height:8px;width:${fill}px;background:#f2b63c"></div><div style="position:absolute;left:0;top:3px;height:2px;width:${fill}px;background:#ffd070"></div>${[126, 252, 378].map((x) => `<div style="position:absolute;left:${x}px;top:-3px;width:10px;height:20px;background:${x <= fill ? '#ffd070' : '#17101f'};box-shadow:0 0 0 2px #a35a2a"></div>`).join('')}</div>${note ? p(110, 30, 200, note, 'color:#ffd070;font-size:18px') : ''}`;

const DEAL = 'dev/table?others=0&state=deal&bare=1&cards=15', PLAY = 'dev/table?others=0&state=play&bare=1&cards=15', FEW = 'dev/table?others=0&state=play&bare=1&cards=13';
const two = [[298, 530], [350, 530]];
const OPTIONS = {
  a: ['A. In the deal', 'No extra screen. The special card is dealt with your cards, and you throw it like a card.', [
    ['Win it', 'You passed a mark, so the next deal has one gold card. It lands last, slams and turns over. About 1 second.', DEAL, [], () => dim(0.5) + rays(196, 330, 330) + sparks(196, 330, 120, 220, 46) + card('change', 121, 220, 150, -4) + p(0, 468, 393, 'Small change', "font:44px/1 'Jacquard 24';color:#ffd070") + p(0, 516, 393, 'Swap up to 3 cards', 'font-size:24px')],
    ['Hold it', 'It is the last card of your hand, always in reach.', FEW, [], () => sparks(352, 520, 50, 76, 9) + card('change', 312, 462, 74, 9)],
    ['Play it', 'Drag it up and let go. Tap the cards to go, and they burn away while new ones slam in.', PLAY, two, () => streak(150, 250, 90, 240, 8) + sparks(196, 262, 90, 150, 26) + card('change', 143, 184, 108, -8) + bar('Keep them', 'Swap 2', 'Tap up to 3 cards')],
  ]],
  b: ['B. The big pick', 'A moment of its own when you win. Then the cards peek over the edge, under your thumb.', [
    ['Win it', 'The lights go down, three cards fly in, you slap one. It bursts open, and the other two turn over. Tap to skip.', DEAL, [], () => dim(0.86) + rays(196, 400, 460, 0.16) + p(0, 128, 393, 'Past 20', "font:56px/1 'Jacquard 24';color:#ffd070") + card('blank', 8, 330, 96, -9, 'filter:brightness(.55)') + card('sweep', 289, 330, 96, 9, 'filter:brightness(.55)') + sparks(196, 396, 130, 230, 60) + card('change', 112, 272, 168, -2) + p(0, 556, 393, 'Small change', 'font-size:36px') + p(0, 594, 393, 'Swap up to 3 cards', 'font-size:22px;color:#cdb9d8')],
    ['Hold it', 'They stick out over the bottom edge, where your thumb is. They bob a little when they can be played.', PLAY, [], () => `<div style="position:absolute;left:0;top:600px;width:393px;height:106px;overflow:hidden">${card('look', 196, 44, 84, -6)}${card('change', 288, 28, 84, 5)}</div>`],
    ['Play it', 'Flick it up. It hits the table, the table shakes, and you tap the cards to go.', PLAY, two, () => `<div style="position:absolute;left:0;top:600px;width:393px;height:106px;overflow:hidden">${card('look', 196, 44, 84, -6)}</div>` + streak(150, 180, 92, 300, 4) + rays(196, 240, 170, 0.14) + sparks(196, 240, 100, 160, 34) + card('change', 136, 152, 120, -5) + bar('Keep them', 'Swap 2', 'Tap up to 3 cards')],
  ]],
  c: ['C. The meter and the reel', 'Points fill the edge of the table. At a mark a reel spins, and you get a button, not a card.', [
    ['Win it', 'The edge fills as your points count. At a mark the reel spins and stops on one. Nothing to choose. About 2 seconds.', DEAL, [], () => dim(0.55) + meter(136) + sparks(131, 60, 20, 70, 22) + rays(196, 370, 300, 0.12) + `<div style="position:absolute;left:104px;top:226px;width:185px;height:290px;background:#17101f;box-shadow:0 0 0 6px #a35a2a,0 8px 0 6px #5a2c1c;overflow:hidden">${icon('doubt', 38, -62, 108, '#a35a2a')}${icon('change', 38, 90, 108, '#ffd070')}${icon('double', 38, 242, 108, '#a35a2a')}<div style="position:absolute;inset:0 0 auto;height:66px;background:rgba(23,16,31,.6)"></div><div style="position:absolute;inset:auto 0 0;height:66px;background:rgba(23,16,31,.6)"></div></div>` + `<div style="position:absolute;left:84px;top:362px;width:18px;height:18px;background:#ffd070"></div><div style="position:absolute;left:291px;top:362px;width:18px;height:18px;background:#ffd070"></div>` + sparks(196, 370, 150, 215, 30) + p(0, 546, 393, 'Small change', 'font-size:36px') + p(0, 584, 393, 'Swap up to 3 cards', 'font-size:22px')],
    ['Hold it', 'Square buttons above Set hand. The gold edge shows how far the next one is.', PLAY, [], () => meter(148) + icon('change', 312, 628, 60) + icon('look', 230, 628, 60, '#f2b63c')],
    ['Play it', 'One tap and it lights up. Tap the cards to go, then swap. The fastest of the three.', PLAY, two, () => meter(148) + icon('look', 230, 628, 60, '#f2b63c') + sparks(342, 658, 40, 70, 16) + icon('change', 312, 622, 60, '#ffd070') + bar('Keep them', 'Swap 2', 'Tap up to 3 cards')],
  ]],
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
await Promise.all(Object.entries(OPTIONS).map(async ([id, [name, about, screens]]) => {
  const shots = await Promise.all(screens.map(async ([, , hash, taps, over]) => {
    const page = await browser.newPage({ viewport: { width: 393, height: 793 }, deviceScaleFactor: 2 });
    await page.goto(`${URL_}#/${hash}`); await page.waitForTimeout(6000);
    for (const [x, y] of taps) { await page.mouse.click(x, y); await page.waitForTimeout(800); }
    await page.evaluate((h) => document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;inset:0;z-index:99;overflow:hidden;font:20px/1.1 'Jersey 10'">${h}</div>`), over());
    await page.waitForTimeout(400);
    return `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
  }));
  const page = await browser.newPage({ viewport: { width: 1330, height: 400 }, deviceScaleFactor: 1.5 });
  await page.goto(`${URL_}#/dev/table?bare=1`); await page.waitForTimeout(1500);
  await page.evaluate((h) => { document.documentElement.style.height = document.body.style.height = 'auto'; document.body.style.overflow = 'visible'; document.body.innerHTML = h; }, `<div style="padding:40px;font:26px/1.15 'Jersey 10'"><h1 style="font:56px/1 'Jacquard 24';margin:0">${name}</h1><p style="color:#cdb9d8;margin:10px 0 28px">${about}</p><div style="display:grid;grid-template-columns:repeat(3,393px);gap:0 35px">${screens.map(([t, l], i) => `<div style="display:flex;flex-direction:column"><p style="font-size:34px">${i + 1}. ${t}</p><p style="color:#cdb9d8;margin:6px 0 16px;flex:1;font-size:24px">${l}</p><img src="${shots[i]}" style="width:393px;display:block"></div>`).join('')}</div></div>`);
  await page.waitForTimeout(500); await page.screenshot({ path: join(here, `option-${id}.png`), fullPage: true });
}));
await browser.close();
