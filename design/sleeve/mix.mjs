/** The mix Igor asked for, on a phone held upright: node design/sleeve/mix.mjs <folder from cards.py> [names]. Needs the game's dev server. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { at, browser, button, card, menu, meter, rays, shot, sheet, sparks, tab, words } from './kit.mjs';
const here = dirname(fileURLToPath(import.meta.url)), only = process.argv.slice(3), wants = (n) => !only.length || only.includes(n);
/** The hand starts right of the tab. */
/** No header: the table begins at the top. The room that gives goes to the hand first, whose back cards show their whole suit. */
const TOP = [['head = Math.max(50, touch + 8)', 'head = 0'], ['two ? 84 : 72', 'two ? 84 : 82']];
export const HAND = [...TOP, ['x: W / 2,\n\t\t\ty: handY', 'x: (46 + W - 6) / 2,\n\t\t\ty: (window.handBox = { y: (handY - CH / 2 * hs * s) * scale, h: handSize(rowPitch) * s * scale }, handY)'], ['w: Math.min(W - 16, 340 * widest + cardW)', 'w: W - 52'],
	// With 17 the cards are a little smaller, so that a 10 still reads as a 10.
	['hs = two ? .7 : 1', 'hs = two ? .7 : cards > 15 ? .9 : 1']];
export const HIDE = '.tb-you,.tb-guide,.tb-bar,.tb-status{visibility:hidden}';
/** On the table, either side of the top row: how the run stands, and the menu. Then the meter over the edge. */
export const head = (b, w, points, hand, best = 84) => at(12, b.top + 24, 90, 90, 'color:#e6c6cc;font-size:18px;line-height:20px', `<b style="display:block;font-weight:400;font-size:46px;line-height:40px;color:#ffd070">${points}</b>Hand ${hand}/10<br>Best ${best}`) + menu(w - 12 - 46, b.top + 28) + meter(b.top, w, points);
/** Special cards at the bottom left, down to the end of the screen. Leaning a little, the second over the first. */
export const held = (b, h, names, up = -1) => { const top = b.status.y - 8; return names.map((n, i) => card(n, 10 + i * 70, top + (i === up ? -20 : i ? 0 : 5), 84, i ? 4 : -4, i === up ? 'box-shadow:0 0 0 4px #ffd070,0 0 26px 6px rgba(255,208,112,.55)' : '')).join(''); };
export const bar = (b, w, line, label, kind, left) => words(left, b.status.y, w - 12 - left, line, 'color:#cdb9d8') + button(left, b.bar.y, w - 12 - left, b.bar.h, label, kind);
/** Where the button begins with 0, 1 and 2 special cards. */
export const SIDE = [12, 110, 178];

/** The table with the new parts. `sort` presses the game's own button first: once is rank, twice is suit. */
export const table = (cards, state, points, hand, names, sort, line, label, kind = 'plain', deal = []) => shot({ deal, act: async (page) => { for (let i = 0; i < { rank: 1, suit: 2 }[sort]; i++) { await page.evaluate(() => document.querySelector('.tb-bar button').click()); await page.waitForTimeout(900); } }, hash: `dev/table?others=0&state=${state}&bare=1&cards=${cards}`, layout: HAND, css: HIDE, over: (b, w, h) => head(b, w, points, hand) + tab(b.hand.y + 2, Math.max(b.hand.h, 116) - 4, sort) + bar(b, w, line, label, kind, SIDE[names.length]) + held(b, h, names) });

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
  await sheet(join(here, 'mix-sort.png'), 'The sort toggle', 'A tap anywhere on it switches. Just dealt, neither side is lit.', [{ t: 'By suit', l: 'The lit side is how the hand lies now.', img: a }, { t: 'By rank, with 17 cards', l: 'The tightest hand. The cards are a tenth smaller, so a 10 still reads as a 10.', img: b }, { t: 'All placed', l: 'The same button turns gold and says Set hand.', img: c }]);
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
    shot({ hash: 'dev/table?others=0&state=deal&bare=1&cards=15', layout: HAND, css: HIDE, texts: NOHINT, wait: 1750, over: (b, w, h) => head(b, w, 21, 4) + tab(b.hand.y + 2, Math.max(b.hand.h, 116) - 4, null) + bar(b, w, '&nbsp;', 'Fill the rest', 'dark', SIDE[1]) + streak(36, 560, 70, 190, 8) + sparks(56, 790, 56, 96, 22) + held(b, h, ['change'], 0) }),
  ]);
  await sheet(join(here, 'mix-win.png'), 'Winning one', 'After Next hand, before the cards are dealt. About 3 seconds, and a tap skips ahead.', [{ t: '1. The meter fills', l: 'The points of the last hand run along the edge. At the mark it bursts.', img: a }, { t: '2. Pick one', l: 'Lights down, three cards slam in. One is always blank.', img: b }, { t: '3. It opens', l: 'The other two turn over, so you see what you missed.', img: c }, { t: '4. Down to the corner', l: 'It drops into its place while the hand is dealt.', img: d }]);
}

if (wants('play')) {
  const play = (names, up, line, label, kind, taps, more = () => '', deal = []) => shot({ deal, hash: 'dev/table?others=0&state=play&bare=1&cards=15', layout: HAND, css: HIDE, taps, over: (b, w, h) => head(b, w, 52, 6) + tab(b.hand.y + 2, Math.max(b.hand.h, 116) - 4, null) + bar(b, w, line, label, kind, SIDE[names.length]) + held(b, h, names, up) + more(b, w, h) });
  const two = [[293, 520], [370, 520]];
  const [a, b, c, d] = await Promise.all([
    play(['look', 'change'], 1, 'Small change: tap up to 3', 'Swap 2', 'gold', two, () => sparks(122, 780, 60, 82, 12)),
    play(['look'], -1, '&nbsp;', 'Swap 2', 'dark', two, () => streak(150, 330, 100, 330, 6) + rays(196, 300, 230, 0.16) + sparks(196, 300, 110, 210, 46) + card('change', 126, 196, 140, -5) + sparks(300, 545, 4, 62, 40) + sparks(358, 550, 4, 62, 40)),
    play(['look'], -1, '5 cards to place', 'Fill the rest', 'plain', [], () => streak(276, 400, 50, 112, 4) + streak(326, 400, 50, 116, 6) + sparks(332, 556, 66, 100, 34), [['...mine, ...DECK', '...mine, "8s", "Td", ...DECK']]),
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
  const open = (names, low) => shot({ hash: 'dev/table?others=0&open=2&state=play&bare=1', layout: HAND, css: HIDE, over: (b, w, h) => head(b, w, 52, 6) + tab(b.hand.y + 2, Math.max(b.hand.h, 116) - 4, null) + (low ? words(178, b.status.y, w - 190, 'Turn 2 of 5. 2 to place', 'color:#cdb9d8') + button(178, b.bar.y, w - 190, b.bar.h, 'Set cards', 'dark') + button(178, b.status.y - 62, w - 190, 44, 'Give up', 'plain', 21) + held(b, h, names) : words(12, b.status.y, w - 24, 'Turn 2 of 5. 2 to place', 'color:#cdb9d8') + button(12, b.bar.y, 112, b.bar.h, 'Give up', 'plain', 21) + button(134, b.bar.y, w - 146, b.bar.h, 'Set cards', 'dark')) });
  const [a, b] = await Promise.all([open([], false), open(['look', 'change'], true)]);
  await sheet(join(here, 'mix-open.png'), 'Open face, with Give up', 'Where a second button goes now that there is room.', [{ t: 'No special cards', l: 'Give up takes the left corner.', img: a }, { t: 'With two', l: 'It moves up, onto the free part of the table.', img: b }]);
}
await browser.close();
