/** The mix Igor asked for, on a phone held upright: node design/sleeve/mix.mjs <folder from cards.py> [names]. Needs the game's dev server. */
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { at, browser, button, card, menu, meter, plate, rays, shot, sheet, SORT, sorts, sparks, src, words } from './kit.mjs';
const here = dirname(fileURLToPath(import.meta.url)), only = process.argv.slice(3), wants = (n) => !only.length || only.includes(n);
/** No header: the table begins at the top. The room that gives goes to the hand first, whose back cards show their whole suit. */
const TOP = [['head = Math.max(50, touch + 8)', 'head = 0'], ['two ? 84 : 72', 'two ? 84 : 82']];
export const HAND = [...TOP, ['air = 12;', 'air = 62;'], ['y: handY', 'y: (window.handBox = { y: (handY - CH / 2 * hs * s) * scale, h: handSize(rowPitch) * s * scale }, handY)']];
export const HIDE = '.tb-you,.tb-guide,.tb-bar,.tb-status{visibility:hidden}';
/** On the table, either side of the top row: how the run stands, and the menu. Then the meter over the edge. */
export const head = (b, w, points, hand, best = 84, streak = 0) => at(12, b.top + (b.top ? 24 : 18), 90, 90, 'color:#e6c6cc;font-size:18px;line-height:20px', `<b style="display:block;font-weight:400;font-size:46px;line-height:${b.top ? 40 : 34}px;color:#ffd070">${points}</b>Hand ${hand}/10<br>${streak ? `<span style="color:#ffd070">${streak} in a row</span>` : `Best ${best}`}`) + menu(w - 12 - 46, b.top + 28) + meter(b.top, w, points);
/** Between the table and the hand, from the left. */
export const keys = (b, on, x = 12) => sorts(x, b.hand.y - SORT.h - 6, on);
/** Special cards at the bottom left, down to the end of the screen. Leaning a little, the second over the first. */
export const held = (b, h, names, up = -1) => { const top = b.status.y - 8; return names.map((n, i) => card(n, 10 + i * 70, top + (i === up ? -20 : i ? 0 : 5), 84, i ? 4 : -4, i === up ? 'box-shadow:0 0 0 4px #ffd070,0 0 26px 6px rgba(255,208,112,.55)' : '')).join(''); };
export const bar = (b, w, line, label, kind, left) => words(left, b.status.y, w - 12 - left, line, 'color:#cdb9d8') + button(left, b.bar.y, w - 12 - left, b.bar.h, label, kind);
/** Where the button begins with 0, 1 and 2 special cards. */
export const SIDE = [12, 110, 178];

/** The table with the new parts. `sort` presses the game's own button first: once is rank, twice is suit. */
export const table = (cards, state, points, hand, names, sort, line, label, kind = 'plain', deal = []) => shot({ deal, act: async (page) => { for (let i = 0; i < { rank: 1, suit: 2 }[sort]; i++) { await page.evaluate(() => document.querySelector('.tb-bar button').click()); await page.waitForTimeout(900); } }, hash: `dev/table?others=0&state=${state}&bare=1&cards=${cards}`, layout: HAND, css: HIDE, over: (b, w, h) => head(b, w, points, hand) + keys(b, sort) + bar(b, w, line, label, kind, SIDE[names.length]) + held(b, h, names) });

if (wants('table')) {
  const [a, b, c] = await Promise.all([
    table(15, 'deal', 14, 2, [], null, '13 cards to place', 'Fill the rest'),
    table(15, 'deal', 28, 4, ['change'], null, '13 cards to place', 'Fill the rest'),
    table(15, 'deal', 52, 6, ['look', 'change'], null, '13 cards to place', 'Fill the rest'),
  ]);
  await sheet(join(here, 'mix-table.png'), 'At the table', 'No header: points, hand and menu lie on the table, beside the top row. 15 cards just dealt.', [{ t: 'No special card', l: 'The button has the whole width.', img: a }, { t: 'One', l: 'It stands in the left corner, off the bottom edge.', img: b }, { t: 'Two, the most you can hold', l: 'The next is at 75.', img: c }]);
}
if (wants('sort')) {
  const [a, b, c] = await Promise.all([
    table(15, 'deal', 52, 6, ['look', 'change'], 'suit', '13 cards to place', 'Fill the rest'),
    table(17, 'deal', 52, 6, ['look', 'change'], 'rank', '13 cards to place', 'Fill the rest'),
    table(15, 'full', 52, 6, ['look', 'change'], 'rank', 'All placed, 2 left out', 'Set hand', 'gold'),
  ]);
  await sheet(join(here, 'mix-sort.png'), 'The sort toggle', 'Two keys, between the table and your hand. Just dealt, neither is lit.', [{ t: 'By suit', l: 'The lit key is how the hand lies now.', img: a }, { t: 'By rank, with 17 cards', l: 'The tightest hand there is.', img: b }, { t: 'All placed', l: 'The same button turns gold and says Set hand.', img: c }]);
}
const EMPTY = [...TOP, ['y: handY', 'y: 3000']], NOHINT = [['Drag the cards up, or tap them', '']];
const night = (a, more = '') => at(0, 0, 393, 852, `background:rgba(23,16,31,${a});${more}`);
const big = (t, y, size = 58) => words(0, y, 393, t, `font:${size}px/1 'Jacquard 24';color:#ffd070`);
const under = (name, what, y) => words(0, y, 393, name, 'font-size:38px') + words(0, y + 42, 393, what, 'font-size:24px;color:#cdb9d8');
const streak = (x, y, w, h, turn) => at(x, y, w, h, `transform:rotate(${turn}deg);background:linear-gradient(rgba(255,208,112,0),rgba(255,208,112,.5))`);

if (wants('win')) {
  const empty = (points, more) => shot({ hash: 'dev/table?others=0&state=deal&bare=1&cards=15', layout: EMPTY, texts: NOHINT, css: HIDE, over: (b, w, h) => head(b, w, points, 4) + more(b, w, h) });
  const [a, b, c, d] = await Promise.all([
    empty(21, (b) => { const y = b.top + 8; return sparks(112, y, 16, 78, 34) + rays(112, y, 120, 0.16) + at(116, y + 30, 84, 40, 'display:grid;place-items:center;font-size:44px;color:#ffd070', '+18'); }),
    empty(21, () => night(0.8) + rays(196, 420, 480, 0.1) + big('Past 20', 176) + card('back', 12, 352, 114, -7) + card('back', 267, 352, 114, 7) + card('back', 139.5, 330, 114, 0) + words(0, 560, 393, 'Pick one', 'font-size:30px')),
    empty(21, () => night(0.86) + rays(196, 420, 480, 0.18) + big('Past 20', 142) + card('blank', 6, 376, 92, -9, 'filter:brightness(.6)') + card('sweep', 295, 376, 92, 9, 'filter:brightness(.6)') + sparks(196, 420, 140, 240, 64) + card('change', 106, 286, 180, -2) + under('Small change', 'Swap up to 3 cards', 590)),
    shot({ hash: 'dev/table?others=0&state=deal&bare=1&cards=15', layout: HAND, css: HIDE, texts: NOHINT, wait: 1750, over: (b, w, h) => head(b, w, 21, 4) + keys(b, null) + bar(b, w, '&nbsp;', 'Fill the rest', 'dark', SIDE[1]) + streak(36, 560, 70, 190, 8) + sparks(56, 790, 56, 96, 22) + held(b, h, ['change'], 0) }),
  ]);
  await sheet(join(here, 'mix-win.png'), 'Winning one', 'After Next hand, before the cards are dealt. About 3 seconds, and a tap skips ahead.', [{ t: '1. The meter fills', l: 'The points of the last hand run along the edge. At the mark it bursts.', img: a }, { t: '2. Pick one', l: 'Lights down, three cards slam in. One is always blank.', img: b }, { t: '3. It opens', l: 'The other two turn over, so you see what you missed.', img: c }, { t: '4. Down to the corner', l: 'It drops into its place while the hand is dealt.', img: d }]);
}

if (wants('play')) {
  const play = (names, up, line, label, kind, taps, more = () => '', deal = []) => shot({ deal, hash: 'dev/table?others=0&state=play&bare=1&cards=15', layout: HAND, css: HIDE, taps, over: (b, w, h) => head(b, w, 52, 6) + keys(b, null) + bar(b, w, line, label, kind, SIDE[names.length]) + held(b, h, names, up) + more(b, w, h) });
  const two = [[305, 540], [366, 540]];
  const [a, b, c, d] = await Promise.all([
    play(['look', 'change'], 1, 'Small change: tap up to 3', 'Swap 2', 'gold', two, () => sparks(122, 780, 60, 82, 12)),
    play(['look'], -1, '&nbsp;', 'Swap 2', 'dark', two, () => streak(150, 330, 100, 330, 6) + rays(196, 300, 230, 0.16) + sparks(196, 300, 110, 210, 46) + card('change', 126, 196, 140, -5) + sparks(306, 530, 4, 62, 40) + sparks(358, 535, 4, 62, 40)),
    play(['look'], -1, '5 cards to place', 'Fill the rest', 'plain', [], () => streak(278, 400, 50, 88, 4) + streak(330, 400, 50, 92, 6) + sparks(334, 540, 66, 100, 34), [['...mine, ...DECK', '...mine, "8s", "Td", ...DECK']]),
    play(['look', 'change'], 0, 'Second look: after the result', 'Fill the rest', 'plain', []),
  ]);
  await sheet(join(here, 'mix-play.png'), 'Playing one', 'Small change as the example. Tap, tap, tap, swap.', [{ t: '1. Tap it', l: 'It jumps up and glows. Tap the cards to go. Tap it again to put it back.', img: a }, { t: '2. Swap 2', l: 'It flies up and hits the table. The two cards burn.', img: b }, { t: '3. New cards', l: 'They slam in. The special card is gone, and the button grows.', img: c }, { t: 'Not yet', l: 'A card for later only says when it works.', img: d }]);
}

if (wants('third')) {
  const three = (gone, more) => shot({ hash: 'dev/table?others=0&state=deal&bare=1&cards=15', layout: EMPTY, texts: NOHINT, css: HIDE, over: (b, w, h) => head(b, w, 77, 8) + night(0.86) + rays(196, 400, 480, 0.12) + big('Keep two', 168) + [['look', 10, -5], ['more', 139, 0], ['change', 266, 5]].map(([n, x, t], i) => card(n, x, (i === 1 ? 316 : 336) + (i === gone ? 34 : 0), i === gone ? 104 : 115, i === gone ? 14 : t, i === gone ? 'filter:brightness(.45) grayscale(.6)' : i === 1 ? 'box-shadow:0 0 30px 6px rgba(255,208,112,.5)' : '')).join('') + words(139, 284, 115, 'New', 'color:#ffd070;font-size:24px') + more(b, w) });
  const [a, b] = await Promise.all([
    three(-1, (b, w) => words(0, 552, w, 'You can hold two. Tap the one to throw away.', 'font-size:22px;color:#cdb9d8')),
    three(2, (b, w) => words(0, 552, w, 'Small change', 'font-size:34px') + words(0, 590, w, 'Swap up to 3 cards', 'font-size:22px;color:#cdb9d8') + button(12, b.bar.y, w - 24, b.bar.h, 'Throw it away', 'gold')),
  ]);
  await sheet(join(here, 'mix-third.png'), 'A third one', 'You hold two and win another.', [{ t: '1. Keep two', l: 'Your two come up beside the new one.', img: a }, { t: '2. Throw it away', l: 'Tap one and it drops. Tap another to change your mind.', img: b }]);
}

if (wants('result')) {
  // Share stands by Home and the most possible in the run's line, as on a computer, so the bottom is the same as at the table.
  const css = '.result .page{padding-top:62px!important;align-content:start!important}.next,.most,.share,.run .sum span:last-child{visibility:hidden!important}';
  const Y = { status: { y: 731 }, bar: { y: 757, h: 49 } };
  const page = (state, names, up, line, label) => shot({ hash: `dev/solo/${state}`, css, wait: 8500, over: (b, w, h) => button(238, 64, 62, 40, 'Share', 'plain', 20) + words(230, 562, 147, 'Most possible <b style="font-weight:400;font-size:30px;color:#f6ead0">25</b>', 'text-align:right;color:#cdb9d8') + bar(Y, w, line, label, 'gold', SIDE[names.length]) + held(Y, h, names, up) + (up >= 0 || state === 'foul' ? sparks(52 + Math.max(0, up) * 70, 780, 58, 84, 14) : '') });
  const [a, b, c, d] = await Promise.all([
    page('foul', ['doubt', 'change'], -1, '&nbsp;', 'Next hand'),
    page('foul', ['doubt', 'change'], 0, 'Benefit of the doubt', 'Try again'),
    page('plain', ['look', 'change'], 0, 'Second look', 'Try again'),
    table(15, 'deal', 6, 2, ['change'], null, '13 cards to place', 'Fill the rest', 'plain', [['As Jh 8h 6h 3h 5c 6d 7s Qs Qd 9d 8c 4c', 'Ks Kh Kd Ts Th Td 7c 7h 4c 4s 2c Qs Qd'], ['shuffle(dealt)', 'shuffle(dealt.slice(0, each))']]),
  ]);
  await sheet(join(here, 'mix-result.png'), 'After a hand', 'The same corner, the same button, the same taps.', [{ t: '1. A foul', l: 'Benefit of the doubt hops in its corner, as it can be used now.', img: a }, { t: '2. Tap it', l: 'The button turns into Try again.', img: b }, { t: '3. Try again', l: 'The same 15 cards, back in your hand. The special card is gone.', img: d }, { t: 'Second look', l: 'The same taps, after any result. The new result counts, even a worse one.', img: c }]);
}
if (wants('open')) {
  const open = (names) => shot({ hash: 'dev/table?others=0&open=2&state=play&bare=1', layout: HAND, css: HIDE, over: (b, w, h) => head(b, w, 52, 6) + keys(b, null) + bar(b, w, 'Turn 2 of 5. 2 to place', 'Set cards', 'dark', SIDE[names.length]) + held(b, h, names) });
  const [a, b] = await Promise.all([open([]), open(['slip', 'rewind'])]);
const one = (n, t, l, r) => `<div style="position:relative;height:190px">${card(n, 0, 0, 126)}<div style="position:absolute;left:150px;top:6px"><p style="margin:0;font-size:32px">${t}</p><p style="margin:6px 0;color:#cdb9d8;font-size:24px">${l}</p><p style="margin:0;color:#ffd070;font-size:24px">${r}</p></div></div>`;
  await sheet(join(here, 'mix-open.png'), 'Open face', 'The same corner, with its own cards. Give up is in the menu.', [{ t: 'No special cards', l: 'The bottom left stays free.', img: a }, { t: 'With two', l: 'The same place and the same taps.', img: b }, { t: 'Four ideas', l: 'About going back, since that is what open face never lets you do.', html: `<div style="display:grid;gap:26px">${one('slip', 'Slip', 'Move 1 card that is already set', 'Common')}${one('found', 'Lost and found', 'Take back a card you left out', 'Medium')}${one('fresh', 'Fresh deal', 'Swap the cards you were just dealt', 'Medium')}${one('rewind', 'Rewind', 'Play your last turn again', 'Rare')}</div>` }], { columns: '393px 393px 440px' });
}
/** Where the game put everything, in its own units. */
const ALL = [['return input.W >= WIDE_FROM ? wide(input) : tall(input)', 'return window.table_ = { ...(input.W >= WIDE_FROM ? wide(input) : tall(input)), s: input.scale }']];
/** The top half of the oval's edge, from the left to the right: its pixels, 5 units each. */
function rim(r) {
  const P = 5, w = Math.round(r.w / P), h = Math.round(r.h / P), rx = w * 0.19, ry = h / 2, out = [];
  for (let y = 0; y < ry; y++) for (let x = 0; x < w; x++) {
    const dx = Math.max(0, rx - x - 0.5, x + 0.5 - (w - rx)), dy = Math.abs(y + 0.5 - ry), k = Math.hypot(dx / rx, dy / ry);
    const d = dx ? ((1 - k) * (rx * (dx / rx) + ry * (dy / ry))) / Math.max(0.001, dx / rx + dy / ry) : ry - dy;
    if (d > 0.4 && d < 2.8) out.push([r.x + x * P, r.y + y * P, Math.atan2(-(y + 0.5 - ry) / h, (x + 0.5 - w / 2) / w)]);
  }
  return out.sort((a, b) => b[2] - a[2]);
}
/** The meter bent over the oval's edge. `ox` and `oy` are where the game begins on the screen. */
function bent(t, s, points, ox, oy, to = 0.88) {
  const all = rim(t), from = 1 - to, part = (p) => from + (to - from) * Math.min(1, p / 75), n = (p) => all[Math.min(all.length - 1, Math.round(all.length * part(p)))], next = [20, 45, 75].find((m) => m > points);
  const paint = (a, b, c) => all.slice(Math.round(all.length * a), Math.round(all.length * b)).map(([x, y]) => `<rect x="${ox + x * s}" y="${oy + y * s}" width="${5 * s + 0.4}" height="${5 * s + 0.4}" fill="${c}"/>`).join('');
  return `<svg style="position:absolute;left:0;top:0;width:100%;height:100%" shape-rendering="crispEdges">${paint(from, to, '#5a2c1c')}${paint(from, part(points), '#f2b63c')}</svg>` + [20, 45, 75].map((m) => { const same = all.filter((q) => Math.abs(q[2] - n(m)[2]) < 0.02), x = ox + (same.reduce((a, q) => a + q[0], 0) / same.length) * s, y = oy + (same.reduce((a, q) => a + q[1], 0) / same.length) * s; return plate(x - 14, y - 10, m, points, next); }).join('');
}
const table_ = (page) => page.evaluate(() => window.table_);
const RUN = [[/done: \[\s*6,\s*14,\s*0\s*\],\s*of: 10,\s*total: 20/, 'done: [6, 14, 0, 12, 20], of: 10, total: 52']];
/** Computers and phones on their side, alone: the tray makes room for the special cards at the left, the sort keys stand in the bar at its start. */
const WIDE = [...ALL, ['x: 20,\n\t\ty: H - 8 - trayH,\n\t\tw: W - 40', 'x: 214,\n\t\ty: H - 8 - trayH,\n\t\tw: W - 234'], ['x: W / 2,\n\t\t\ty: tray.y', 'x: tray.x + tray.w / 2,\n\t\t\ty: tray.y']];
async function side(w, h, safe, names, cards, state, sort, label, kind, line) {
  let t;
  return shot({ w, h, safe, frame: false, layout: WIDE, deal: RUN, css: `.tb{padding:0 ${safe[2] ?? 0}px ${safe[1]}px ${safe[2] ?? 0}px!important}.tb-guide,.tb-bar{visibility:hidden}`, hash: `dev/table?others=0&state=${state}&bare=1&cards=${cards}`,
    act: async (page) => { for (let i = 0; i < ({ rank: 1, suit: 2 }[sort] ?? 0); i++) { await page.evaluate((k) => document.querySelectorAll('.tb-bar button')[k].click(), h > 500 ? 1 : 0); await page.waitForTimeout(900); } t = await table_(page); },
    over: () => { const { s } = t, ox = safe[2] ?? 0, X = (v) => ox + v * s, Y = (v) => v * s, desk = h > 500, bw = desk ? 104 : 66, main = desk ? 210 : 170, by = Y(t.bar.y), bh = t.bar.h * s, tx = X(t.tray.x), right = X(t.tray.x + t.tray.w), mx = right - main;
      return bent(t.tables[0], s, 52, ox, 0, desk ? 0.88 : 0.8) + menu(w - ox - 14 - 46, 10) + sorts(tx, by, sort, bh) + words(tx + 150, by + bh / 2 - 13, mx - tx - 164 - (desk ? 104 : 0), line, `color:#cdb9d8;text-align:right;font-size:${desk ? 24 : 20}px`) + (desk ? button(mx - 100, by + 4, 86, bh - 8, 'Reset', 'plain', 22) : '') + button(mx, by + 4, main, bh - 8, label, kind)
        + names.map((n, i) => card(n, X(16) + i * (bw * 0.82), h - bw * 1.33 + (i ? 0 : 5), bw, i ? 4 : -4)).join('') + (desk ? '' : at(w / 2 - 110, h - 10, 220, 5, 'border-radius:3px;background:#f6ead0')); } });
}
if (wants('sizes')) {
  const short = (cards, state, sort, line, label, kind) => shot({ w: 375, h: 553, safe: [0, 0], frame: false, layout: HAND, css: HIDE, hash: `dev/table?others=0&state=${state}&bare=1&cards=${cards}`, over: (b, w, h) => head(b, w, 52, 6) + keys(b, sort) + bar(b, w, line, label, kind, SIDE[2]) + held({ ...b, status: { y: b.status.y + 4 } }, h, ['look', 'change']) });
  const [a, b, c, d] = await Promise.all([short(15, 'deal', null, '13 cards to place', 'Fill the rest', 'plain'), short(17, 'deal', null, '13 cards to place', 'Fill the rest', 'plain'), side(852, 393, [0, 21, 59], ['look', 'change'], 15, 'deal', null, 'Fill the rest', 'plain', '13 cards to place'), side(852, 393, [0, 21, 59], ['look', 'change'], 17, 'play', 'rank', 'Fill the rest', 'plain', '5 cards to place')]);
  await sheet(join(here, 'mix-short.png'), 'A short phone', '375 by 553, the smallest there is.', [{ t: '15 cards', l: 'The special cards stand lower.', img: a, w: 375 }, { t: '17 cards', l: 'Nothing covers the hand.', img: b, w: 375 }]);
  await sheet(join(here, 'mix-side.png'), 'A phone on its side', 'The run stays on the board at the left, the special cards below it.', [{ t: '15 cards just dealt', l: 'The meter bends over the edge of the table.', img: c, w: 852 }, { t: 'By rank, dealt 17', l: 'The sort keys stand at the start of the hand.', img: d, w: 852 }], { columns: '852px' });
}
if (wants('desk')) {
  const [a, b] = await Promise.all([side(1280, 800, [0, 0], ['look', 'change'], 15, 'deal', null, 'Fill the rest', 'plain', '13 cards to place'), side(1280, 800, [0, 0], ['change'], 15, 'full', 'rank', 'Set hand', 'gold', 'All placed, 2 left out')]);
  await sheet(join(here, 'mix-computer.png'), 'On a computer', 'The same parts, with room to spare.', [{ t: 'Just dealt, two special cards', l: '', img: a, w: 1280 }, { t: 'All placed, one special card', l: '', img: b, w: 1280 }], { columns: '1280px', scale: 1 });
}
if (wants('friends')) {
  // Friends stay above the table. Yours, the menu and the clock lie on it.
  const layout = [...ALL, ...HAND, ['x: others ? W / 2 + 8 : W - 12 - guideW - 48', 'x: W - 38'], ['y: head / 2 + 2', 'y: top + 98']];
  const page = (hash, big, one, two, line) => { let t; return shot({ hash, layout, css: HIDE, act: async (p) => { t = await table_(p); }, over: (b, w) => { const y = b.top + t.tables[0].y * t.s; return at(12, y + 24, 90, 90, 'color:#e6c6cc;font-size:18px;line-height:20px', `<b style="display:block;font-weight:400;font-size:46px;line-height:40px;color:#ffd070">${big}</b>${one}<br>${two}`) + menu(w - 58, y + 28) + keys(b, null) + bar(b, w, line, 'Fill the rest', 'plain', 12); } }); };
  const [a, b] = await Promise.all([page('dev/table?others=3&state=play&bare=1&cards=13', '+14', 'Round 4/10', '2nd', '5 cards to place'), page('dev/table?others=0&two=1&state=deal&bare=1&cards=13', '19', 'Round 2/5', 'Best 27', '26 cards to place')]);
  await sheet(join(here, 'mix-friends.png'), 'The other games', 'The same top, the same sort keys. No special cards here.', [{ t: 'With friends', l: 'Friends above the table. The clock goes under the menu, and the edge still burns down.', img: a }, { t: 'Two hands', l: 'The tabs stay on top.', img: b }]);
}
/** A playing card from the game's own sheet. */
const SHEET = `data:image/png;base64,${readFileSync(join(here, '../art/sprites/cards.png')).toString('base64')}`;
const playing = (c, x, y, w, more = '') => at(x, y, w, (w * 62) / 42, `image-rendering:pixelated;background:url(${SHEET}) -${('23456789TJQKA'.indexOf(c[0]) * w)}px -${('shdc'.indexOf(c[1]) * w * 62) / 42}px / ${w * SHEET_W}px auto;${more}`);
const SHEET_W = 13;
const GLOW = 'box-shadow:0 0 0 4px #f2b63c,0 0 22px 4px rgba(255,208,112,.5);';
/** Open face at a turn. `change` is put in the demo before the cards are dealt, `more` gets where a spot is. */
const openFace = (turn, names, up, line, label, kind, { change = [], more = () => '', streak = 0, points = 52, hand = 6 } = {}) => { let t; return shot({
  hash: `dev/table?others=0&open=${turn}&state=play&bare=1`, layout: [...ALL, ...HAND], css: HIDE, deal: change, act: async (page) => { t = await table_(page); },
  over: (b, w, h) => { const col = (i) => (i < 3 ? i - 1 : ((i - 3) % 5) - 2), row = (i) => (i < 3 ? 0 : i < 8 ? 1 : 2), s = t.s, spot = (i, more) => at((t.boardX[0] + col(i) * 64 * t.boardScale - 29 * t.boardScale) * s, b.top + (t.boardY + row(i) * 93 * t.boardScale - 43 * t.boardScale) * s, 58 * t.boardScale * s, 86 * t.boardScale * s, more);
    return head(b, w, points, hand, 84, streak) + keys(b, null) + bar(b, w, line, label, kind, SIDE[names.length]) + held(b, h, names, up) + more({ b, w, h, spot }); } }); };
const NOW = (cards) => [['.slice(-deal);', `.slice(0, 0).concat(${JSON.stringify(cards)});`]];

if (wants('open-play')) {
  const [a, b, c, d] = await Promise.all([
    openFace(4, ['slip', 'rewind'], 0, 'Slip: a card, then a spot', 'Move it', 'gold', { more: ({ spot }) => spot(0, GLOW) + spot(6, 'box-shadow:inset 0 0 0 4px #ffd070;background:rgba(255,208,112,.18)') }),
    openFace(4, ['rewind'], -1, 'Turn 4 of 5. 2 to place', 'Set cards', 'dark', { change: [['const fixed = spots.filter', 'spots[6] = spots[0]; spots[0] = null; const fixed = spots.filter']], more: ({ spot, b }) => sparks(275, 260, 50, 84, 26) }),
    openFace(4, ['found', 'fresh'], 0, 'Lost and found: tap 1', 'Take it back', 'gold', { more: ({ b, w }) => { const y = b.hand.y - 104; return words(170, y - 26, w - 182, 'You left these out', 'color:#e6c6cc') + playing('Ks', 206, y, 62, GLOW) + playing('2h', 284, y + 2, 62); } }),
    openFace(4, ['fresh'], -1, 'Turn 4 of 5. 2 to place', 'Set cards', 'dark', { change: NOW(['9c', '5d', '4s', 'Ks']), more: () => sparks(296, 520, 50, 84, 28) }),
  ]);
  await sheet(join(here, 'open-play-1.png'), 'Slip, and Lost and found', 'Open face. The same taps as in the normal game.', [{ t: '1. Slip', l: 'Tap a card you set before, then the free spot it should go to.', img: a }, { t: '2. Move it', l: 'It hops over. Slip is gone, and your turn goes on.', img: b }, { t: '1. Lost and found', l: 'The cards you left out come up beside the sort keys. Tap one.', img: c }, { t: '2. Take it back', l: 'It joins your hand. You still place 2, and leave the rest.', img: d }]);
  const [e, f, g, i] = await Promise.all([
    openFace(4, ['fresh', 'rewind'], 0, 'Fresh deal: all 3', 'Swap 3', 'gold', {}),
    openFace(4, ['rewind'], -1, 'Turn 4 of 5. 2 to place', 'Set cards', 'dark', { change: NOW(['Ks', 'Tc', '2d']), more: ({ b }) => [0, 1, 2].map((k) => at(102 + k * 66, b.hand.y - 92, 56, 88, 'transform:rotate(4deg);background:linear-gradient(rgba(255,208,112,0),rgba(255,208,112,.5))')).join('') + sparks(196, 530, 90, 160, 40) }),
    openFace(4, ['slip', 'rewind'], 1, 'Rewind: your last turn', 'Go back', 'gold', { more: ({ spot }) => spot(11, GLOW) + spot(1, GLOW) }),
    openFace(3, ['slip'], -1, 'Turn 3 of 5. 2 to place', 'Set cards', 'dark', { change: NOW(['6h', '6d', '2h']), more: () => sparks(196, 530, 90, 160, 40) }),
  ]);
  await sheet(join(here, 'open-play-2.png'), 'Fresh deal, and Rewind', 'Open face. The same taps as in the normal game.', [{ t: '1. Fresh deal', l: 'Nothing to choose: all the cards of this turn go.', img: e }, { t: '2. Swap 3', l: 'They burn, and three new ones slam in.', img: f }, { t: '1. Rewind', l: 'The cards of your last turn light up.', img: g }, { t: '2. Go back', l: 'That turn starts again, with the same cards. Then the ones you just saw come back.', img: i }]);
}

if (wants('streak')) {
  const css = '.result .page{padding-top:62px!important;align-content:start!important}.next,.most,.share{visibility:hidden!important}';
  const result = (hands, line, gold, more, bars) => shot({ hash: 'dev/solo/open', css, wait: 8500, texts: [], act: async (page) => { await page.evaluate(([line, gold, bars, total]) => {
    const p = document.querySelector('.result header p'); p.innerHTML = line; if (gold) p.style.color = '#ffd070';
    document.querySelectorAll('.bars .value').forEach((v, i) => { if (bars[i] === undefined) return; v.textContent = bars[i]; const li = v.parentElement; li.style.setProperty('--part', bars[i] / 24); });
    document.querySelector('.run .sum b').textContent = total; }, [line, gold, bars, bars.reduce((x, y) => x + y, 0)]); },
    solo: [[/H\.six,\s*H\.foul,\s*H\.nothing/, hands]], over: (b, w, h) => { const Y = { status: { y: 731 }, bar: { y: 757, h: 49 } }; return button(238, 64, 62, 40, 'Share', 'plain', 20) + bar(Y, w, '&nbsp;', 'Next hand', 'gold', SIDE[1]) + held(Y, h, ['rewind']) + more; } });
  const [a, b, c] = await Promise.all([
    openFace(3, ['rewind'], -1, 'Turn 3 of 5. 2 to place', 'Set cards', 'dark', { streak: 2, points: 21, hand: 3 }),
    result('H.six, H.fourteen, H.record', '3 in a row without a foul: +3', true, sparks(150, 120, 60, 130, 22), [6, 15, 21]),
    result('H.six, H.fourteen, H.foul', 'A row beats the one below it. Streak over.', false, '', [6, 15, 0]),
  ]);
  await sheet(join(here, 'open-streak.png'), 'The streak', 'Open face. Every hand in a row without a foul pays more: +2, +3, +4, then +5 each.', [{ t: 'While you play', l: 'It stands top left, from two in a row on.', img: a }, { t: 'It pays', l: '18 for the hand and 3 for the streak, so the run gets 21.', img: b }, { t: 'A foul ends it', l: 'Giving up does too. The next streak starts from nothing.', img: c }]);
}

if (wants('choice')) {
  const page = (w, h, special) => shot({ w, h, safe: [0, 0], frame: false, hash: 'alone', wait: 2500, css: w < 900 ? '.sheet{padding-top:64px!important}' : '', over: () => (w < 900 ? words(34, 21, 70, '14:06', 'font:600 17px Helvetica,Arial,sans-serif') + at(w / 2 - 63, 11, 126, 37, 'border-radius:20px;background:#000') : ''),
    act: (p) => p.evaluate(([special, wide, one, two]) => {
      const pick = (on) => `<fieldset class="choice" style="grid-column:1/-1;margin:0;padding:0;border:0;min-width:0"><div>${['Plain', 'Special cards'].map((t, i) => `<label style="flex:${i ? 1.5 : 1}"><input type="radio" ${i === +on ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
      const modes = [...document.querySelectorAll('.mode')];
      for (const [i, on] of [[0, special], [2, special]]) {
        const m = modes[i], pics = m.querySelector('.mode-cards'), rows = pics.querySelectorAll('.card-row');
        if (wide) { rows[0].remove(); pics.style.height = '116px'; pics.style.flexDirection = 'row'; }
        if (on) { const row = pics.querySelector('.card-row'), cards = [...row.children]; if (cards.length > 3) cards.slice(3).forEach((c) => c.remove());
          pics.insertAdjacentHTML('beforeend', (i ? two : one).map((src, k) => `<img src="${src}" style="width:63px;height:93px;image-rendering:pixelated;rotate:${k ? 5 : -5}deg;margin-left:${k ? -16 : wide ? 10 : 14}px">`).join('')); }
        m.querySelector('.records').insertAdjacentHTML(wide ? 'beforebegin' : 'afterend', pick(on));
        const best = m.querySelectorAll('.records dd'); best.forEach((d, k) => { d.className = ''; d.textContent = (on ? (i ? [24, 88] : [38, 131]) : (i ? [21, 57] : [30, 84]))[wide ? k : 1]; });
      }
    }, [special, w >= 900, [src('look'), src('change')], [src('slip'), src('rewind')]]) });
  const [a, b, c] = await Promise.all([page(393, 852, false), page(393, 852, true), page(1280, 800, true)]);
  await sheet(join(here, 'mix-choice.png'), 'Starting a run', 'In Play alone. One hand and Open face each have the choice. The last one you picked stays.', [{ t: 'Plain', l: 'As it is today.', img: a }, { t: 'Special cards', l: 'Its own records, so the two never mix.', img: b }]);
  await sheet(join(here, 'mix-choice-computer.png'), 'Starting a run, on a computer', 'Two hands stays as it is.', [{ t: 'Special cards', l: '', img: c, w: 1280 }], { columns: '1280px', scale: 1 });
}
await browser.close();
