/** The mix Igor asked for, on a phone held upright: node design/sleeve/mix.mjs <folder from cards.py> [names]. Needs the game's dev server. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { at, browser, button, card, menu, meter, shot, sheet, tab, words } from './kit.mjs';
const here = dirname(fileURLToPath(import.meta.url)), only = process.argv.slice(3), wants = (n) => !only.length || only.includes(n);
/** The hand starts right of the tab. */
export const HAND = [['x: W / 2,\n\t\t\ty: handY', 'x: (46 + W - 6) / 2,\n\t\t\ty: handY'], ['w: Math.min(W - 16, 340 * widest + cardW)', 'w: W - 52'],
	// With 17 the cards are a little smaller, so that a 10 still reads as a 10.
	['hs = two ? .7 : 1', 'hs = two ? .7 : cards > 15 ? .9 : 1']];
export const HIDE = '.tb-you,.tb-guide,.tb-bar,.tb-status{visibility:hidden}';
export const head = (b, w, points, hand, more = '') => { const y = b.guide.y; return at(14, y, 230, 46, 'display:flex;align-items:center;gap:12px', `<b style="font-weight:400;font-size:42px;line-height:1;color:#ffd070">${points}</b><span style="color:#cdb9d8;font-size:21px">Hand ${hand} of 10</span>`) + more + menu(w - 12 - 46, y); };
/** Special cards at the bottom left, down to the end of the screen. Leaning a little, the second over the first. */
export const held = (b, h, names, up = -1) => { const top = b.status.y - 8; return names.map((n, i) => card(n, 10 + i * 70, top + (i === up ? -14 : i ? 0 : 5), 84, i ? 4 : -4, i === up ? 'filter:drop-shadow(0 0 0 #ffd070)' : '')).join(''); };
export const bar = (b, w, line, label, kind, left) => words(left, b.status.y, w - 12 - left, line, 'color:#cdb9d8') + button(left, b.bar.y, w - 12 - left, b.bar.h, label, kind);
/** Where the button begins with 0, 1 and 2 special cards. */
export const SIDE = [12, 110, 178];
/** The hand's box, from the game's own numbers, measured once on this size. */
export const HANDBOX = { y: 504, h: 190 };

/** The table with the new parts. `sort` presses the game's own button first: once is rank, twice is suit. */
export const table = (cards, state, points, hand, names, sort, line, label, kind = 'plain') => shot({ act: async (page) => { for (let i = 0; i < { rank: 1, suit: 2 }[sort]; i++) { await page.evaluate(() => document.querySelector('.tb-bar button').click()); await page.waitForTimeout(900); } }, hash: `dev/table?others=0&state=${state}&bare=1&cards=${cards}`, layout: HAND, css: HIDE, over: (b, w, h) => head(b, w, points, hand) + meter(b.guide.y + b.guide.h + 3, w, points) + tab(HANDBOX.y, HANDBOX.h, sort) + bar(b, w, line, label, kind, SIDE[names.length]) + held(b, h, names) });

if (wants('table')) {
  const [a, b, c] = await Promise.all([
    table(15, 'deal', 14, 2, [], null, '13 cards to place', 'Fill the rest'),
    table(15, 'deal', 28, 4, ['change'], null, '13 cards to place', 'Fill the rest'),
    table(15, 'deal', 52, 6, ['look', 'change'], null, '13 cards to place', 'Fill the rest'),
  ]);
  await sheet(join(here, 'mix-table.png'), 'At the table', 'Sort in the yellow, special cards in the blue. 15 cards just dealt.', [{ t: 'No special card', l: 'The button has the whole width.', img: a }, { t: 'One', l: 'It stands in the left corner, off the bottom edge.', img: b }, { t: 'Two, the most you can hold', l: 'The next is at 75.', img: c }]);
}
if (wants('sort')) {
  const [a, b, c] = await Promise.all([
    table(15, 'deal', 52, 6, ['look', 'change'], 'suit', '13 cards to place', 'Fill the rest'),
    table(17, 'deal', 52, 6, ['look', 'change'], 'rank', '13 cards to place', 'Fill the rest'),
    table(15, 'full', 52, 6, ['look', 'change'], 'rank', 'All placed, 2 left out', 'Set hand', 'gold'),
  ]);
  await sheet(join(here, 'mix-sort.png'), 'The sort toggle', 'A tap anywhere on it switches. Just dealt, neither side is lit.', [{ t: 'By suit', l: 'The lit side is how the hand lies now.', img: a }, { t: 'By rank, with 17 cards', l: 'The tightest hand. The cards are a tenth smaller, so a 10 still reads as a 10.', img: b }, { t: 'All placed', l: 'The same button turns gold and says Set hand.', img: c }]);
}
await browser.close();
