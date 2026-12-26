import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { SLEEVE } from '@scoop/rules';
import { en } from '../web/src/text/en.ts';
import { xpFor } from '../web/src/xp/xp.ts';

/**
 * Every button whole, and clear of the status bar, the island and the home indicator. The screens come from the demos
 * (`#/dev/…`) with made-up data. The insets are Chromium's stand-in for an iPhone's; a real one can still differ.
 */
interface Size { width: number; height: number; top?: number; bottom?: number; side?: number; /** Opened from its icon. */ icon?: boolean; /** Only for the table. */ table?: boolean }
const SIZES: Record<string, Size> = {
  // iOS puts the page under the status bar here, so there is no inset at the top and 59 less to use: the screen is 393x852.
  'iPhone, from its icon': { width: 393, height: 793, bottom: 34, icon: true },
  'iPhone, the whole screen': { width: 393, height: 852, top: 59, bottom: 34 },
  // Pro, from 16 on. With special cards the page ends where their button begins, so there every pixel counts.
  'iPhone Pro, from its icon': { width: 402, height: 874, top: 62, bottom: 34, icon: true },
  'iPhone Pro, the whole screen': { width: 402, height: 874, top: 62, bottom: 34 },
  'iPhone Max': { width: 440, height: 956, top: 62, bottom: 34 },
  'iPhone 14': { width: 390, height: 844, top: 47, bottom: 34 },
  'iPhone SE': { width: 375, height: 667, top: 20 },
  'iPhone SE, in Safari': { width: 375, height: 553 },
  'iPhone, in Safari': { width: 393, height: 660 },
  'iPhone 14, in Safari': { width: 390, height: 664 },
  'a small Android': { width: 360, height: 640 },
  // Shorter than any we promise every screen for. The table fits it.
  'a small Android, in the browser': { width: 360, height: 560, table: true },
  'iPhone on its side': { width: 852, height: 393, bottom: 21, side: 59 },
  'a large iPhone on its side': { width: 932, height: 430, bottom: 21, side: 59 },
  'a tablet': { width: 820, height: 1180 },
  'a tablet on its side': { width: 1180, height: 820 },
  'a small computer': { width: 1024, height: 768 },
  'a computer': { width: 1280, height: 800 },
  'a large computer': { width: 1920, height: 1080 },
};

interface Screen { at: string; /** The table without Reset: you wait, or a special card has its place. */ noReset?: boolean; /** Where to go from there. */ then?: string; /** Pressed once it is ready, one after the other. */ press?: string | string[]; /** There once the screen has settled. */ ready: string; buttons: string; /** Nothing to scroll. */ still?: string; /** The same for a screen without a result: all of it in sight, at every size. */ whole?: string; /** What the device has kept. */ kept?: Record<string, unknown>; /** This may scroll on a small phone, but not from 393 by 793 up. Its buttons are whole once they are in sight. */ scrolls?: string; /** Forms scroll when the phone is on its side. */ upright?: boolean; /** With a card back just unlocked, or a back and all the places at once. */ unlock?: 'one' | 'many'; /** Where the table stands. */ room?: string; /** Share is there, clear of the points. */ share?: boolean; /** The line of the experience is there, with its words. */ xp?: boolean }
/** A run with `hands` behind it and the next on the table. */
const runOf = (mode: string, cards: number, hands: number) => {
  const dealt = 'Ks Kh Kd Qs Qd Ts Th Td 7c 7h 4c 4s 2c 3h 5d 6d 8s'.split(' ').slice(0, mode.startsWith('open') ? 5 : cards), spots = 'Ks Kh Kd Ts Th Td 7c 7h 4c 4s 2c Qs Qd'.split(' ');
  const board = { spots, status: 'played', bonuses: [0, 0, 7], points: 7 }, empty = Array(13).fill(null), two = mode === 'two';
  return {
    version: 1, id: `${mode}${cards}`, mode, cards, bestRunBefore: null, over: false,
    done: Array.from({ length: hands }, (_, i) => ({ id: `${mode}${cards}-${i}`, dealt, boards: two ? [board, board] : [board], points: 7, bestBefore: null })),
    deal: { id: `${mode}${cards}-now`, dealt, boards: two ? [empty, empty] : [empty], ...(mode.startsWith('open') && { turn: 0 }) },
    ...(mode.endsWith('sleeve') && { sleeve: { step: hands, held: [], passed: 0, more: false, win: null } }),
  };
};
const best = { one: { bestHand: 47, bestRun: 129 }, two: { bestRound: 188, lastRun: 1212 }, open: { bestHand: 38, bestRun: 184 } }, bestWith = { bestHand: 138, bestRun: 1284 };
const PLAYED = { 'scoop.solo.played': { 'one.15': 1 }, 'scoop.solo.records': best, 'scoop.solo.records.15': best, 'scoop.solo.records.17': best, 'scoop.solo.records.sleeve.17': bestWith, 'scoop.solo.records.opensleeve.17': bestWith, 'scoop.xp': { version: 1, hands: {}, told: 99, toldRooms: 99 } };
const OPEN_RUNS = { 'scoop.solo.played': { 'one.17': 1, 'opensleeve.17': 2 }, 'scoop.solo.run.one.17': runOf('one', 17, 2), 'scoop.solo.run.opensleeve.17': runOf('opensleeve', 17, 5) };
const MANY_RUNS = {
  'scoop.solo.played': { 'sleeve.17': 3, 'opensleeve.17': 2 }, 'scoop.solo.run.sleeve.17': runOf('sleeve', 17, 9), 'scoop.solo.run.one': runOf('one', 13, 2), 'scoop.solo.run.two.17': runOf('two', 17, 3),
  'scoop.solo.run.opensleeve.17': runOf('opensleeve', 17, 9), 'scoop.solo.run.open.17': runOf('open', 17, 1),
};
const result = { ready: '.result.done', buttons: '.page button', still: '.page', share: true, xp: true }, end = { ready: '.run-end.done', buttons: '.page button', still: '.page', xp: true };
const live = { ready: '.st-button:not(.st-share)', buttons: '.st-button, .menu-key, .away-bar .key' };
const games = { at: 'menus', then: '#/alone', ready: '.again', buttons: '.back, .game, .reset-records, .again .key', whole: '.sheet' };
const asks = (kind: string): Screen => ({ at: 'menus', then: '#/alone', ready: '.game', press: `.game[data-game=${kind}]`, buttons: 'dialog :is(.asks-close, .ask label, .key)', whole: 'dialog' });
const SCREENS: Record<string, Screen> = {
  'one hand': { at: 'solo/record', ...result },
  'two hands': { at: 'solo/two-record', ...result },
  'open face, Fantasyland next': { at: 'solo/open-fantasy', ...result },
  'open face, Fantasyland next, a new back': { at: 'solo/open-stays', ...result, unlock: 'one' },
  'open face, a streak': { at: 'solo/open-streak', ...result },
  'open face, a streak over': { at: 'solo/open-streak-over', ...result },
  'end of a run of open face': { at: 'solo/end-open', ...end },
  'two hands, a foul': { at: 'solo/two-foul', ...result },
  'one hand, not sure of the most': { at: 'solo/unsure', ...result },
  'two hands, not sure of the most': { at: 'solo/two-unsure', ...result },
  'end of a run': { at: 'solo/end', ...end },
  'end of a run of two': { at: 'solo/end-two', ...end },
  'one hand, a new back': { at: 'solo/record', ...result, unlock: 'one' },
  'two hands, a new back': { at: 'solo/two-record', ...result, unlock: 'one' },
  'end of a run, a new back': { at: 'solo/end', ...end, unlock: 'one' },
  'one hand, many new things': { at: 'solo/record', ...result, unlock: 'many', room: 'laundromat' },
  'two hands, many new things': { at: 'solo/two-record', ...result, unlock: 'many', room: 'mountain-hut' },
  'end of a run, in the cabin': { at: 'solo/end', ...end, unlock: 'many', room: 'ships-cabin' },
  'end of a match, on the roof': { at: 'menus/finished', ...live, unlock: 'many', room: 'rooftop' },
  ...Object.fromEntries(['night-train', 'laundromat', 'mountain-hut', 'aquarium', 'ships-cabin', 'projection-booth', 'rooftop'].map((room) => [`arranging, ${room}`, { at: 'menus/arranging', ready: '.tb-place .tb-bar', buttons: '.tb-bar button, .tb-guide, .tb-tab', room }])),
  standings: { at: 'menus/standings', ...live, share: true },
  'standings, many points': { at: 'standings/22/clean', ...live, share: true },
  'standings, many new things': { at: 'menus/standings', ...live, share: true, unlock: 'many' },
  'last hand of a run': { at: 'solo/last', ...result },
  'one hand, not worked out yet': { at: 'solo/time', ...result, xp: false },
  'standings while away': { at: 'menus/away-standings', ...live },
  'end of a match': { at: 'menus/finished', ...live },
  'showdown while away': { at: 'menus/away-showdown', ready: '.away-bar', buttons: '.menu-key, .away-bar .key' },
  arranging: { at: 'menus/arranging', ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide, .tb-tab' },
  // Everything beside the top row at its widest, and 17 cards.
  ...Object.fromEntries([['many points lost', 'others=3&state=play&total=-128'], ['one friend, the last seconds', 'others=1&state=last10&cards=17&total=-128'], ['one special card', 'others=0&state=deal&cards=17&from=110'], ['two special cards', 'others=0&state=full&cards=17&from=178'], ['two hands, 34 cards', 'two=1&state=play&cards=17'], ['a first run', 'others=0&state=play&first=1&from=12']]
    .map(([name, at]) => [`arranging, ${name}`, { at: `table?${at}&bare=1`, ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide, .tb-tab' }])),
  'arranging alone': { at: 'table?others=0&state=play&bare=1', ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide, .tb-tab' },
  'open face, a turn': { at: 'table?others=0&open=3&state=full&bare=1', ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide, .tb-tab' },
  'open face, a turn on a streak': { at: 'table?others=0&open=2&state=play&bare=1&streak=9', ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide' },
  'open face, the extra turn': { at: 'table?others=0&open=6&state=play&bare=1&out=1', ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide' },
  'open face, Fantasyland': { at: 'table?others=0&open=14&state=play&bare=1', ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide, .tb-tab' },
  'open face, the first cards': { at: 'table?others=0&open=1&state=deal&bare=1', ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide' },
  ...Object.fromEntries([['two friends', 'others=2&open=4&state=full'], ['two thrown away', 'others=2&open=3&state=play&out=2'], ['three friends', 'others=3&open=5&state=play'], ['their turn', 'others=3&open=3&state=play&wait=1'], ['Fantasyland with friends', 'others=3&open=14&state=play'], ['someone in Fantasyland', 'others=2&open=3&state=full&fantasy=1']]
    .map(([name, at]) => [`open face, ${name}`, { at: `table?${at}&bare=1`, ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide, .tb-tab' }])),
  // With the longest line there is, and with a button of their own.
  ...Object.fromEntries([['two special cards held', 'cards=17&state=deal&sleeve=doubt,look', 0], ['a swap lifted', 'cards=15&state=play&sleeve=look,sweep', 1], ['Two more lifted, the hand doubled', 'cards=15&state=full&sleeve=more&double=1', 0], ['Slip lifted', 'open=4&state=play&sleeve=slip,rewind', 0], ['the extra turn with two held', 'open=6&state=play&out=1&sleeve=slip,rewind', null], ['Lost and found lifted', 'open=5&state=play&lost=4&sleeve=found,fresh', 0], ['Fresh deal lifted, the first turn', 'open=1&state=play&sleeve=found,fresh', 1], ['Rewind lifted', 'open=3&state=play&sleeve=slip,rewind', 1], ['two held in Fantasyland', 'open=14&state=play&sleeve=slip,rewind', null], ['no special card yet', 'cards=17&state=play&sleeve=', null]]
    .map(([name, at, up]): [string, Screen] => [`arranging, ${name}`, { at: `table?others=0&${at}&bare=1`, ready: '.tb-bar', ...(up !== null && { press: `[data-held="${up}"]` }), noReset: up !== null && String(at).startsWith('open'), buttons: '.tb-bar button, .tb-guide' }])),
  'winning a special card': { at: 'sleeve/win', ready: '.sleeve-win > button:nth-of-type(3)', buttons: '.sleeve-win > button' },
  'a third special card': { at: 'sleeve/keep', ready: '.sleeve-win > button[aria-pressed]', press: '.sleeve-win > button:nth-of-type(3)', buttons: '.sleeve-win > button' },
  // A hand that can still be tried again gives nothing yet, so those have no line of the experience.
  ...Object.fromEntries(['sleeve', 'sleeve-look', 'sleeve-double', 'sleeve-foul', 'sleeve-none', 'sleeve-record', 'sleeve-record-held', 'sleeve-last', 'sleeve-open', 'sleeve-open-fantasy'].map((at): [string, Screen] => [`one hand with special cards, ${at}`, { at: `solo/${at}`, ...result, buttons: '.page button, .held-bar button', xp: !['sleeve', 'sleeve-look', 'sleeve-double', 'sleeve-last'].includes(at) }])),
  'one hand with special cards, one lifted': { at: 'solo/sleeve', ...result, buttons: '.page button, .held-bar button', press: '[data-held="0"]', xp: false },
  'one hand with special cards, a new back': { at: 'solo/sleeve-foul', ...result, buttons: '.page button, .held-bar button', unlock: 'one' },
  'waiting room, open face': { at: 'menus/lobby-open', ready: '.lobby', buttons: '.lobby-foot .key', upright: true },
  'arranging two hands': { at: 'table?two=1&cards=17&state=full&bare=1', ready: '.tb-bar', buttons: '.tb-bar button, .tb-guide, .tb-tab' },
  'hand set, waiting': { at: 'table?others=3&state=wait&bare=1', ready: '.tb-edit', noReset: true, buttons: '.tb-bar button, .tb-guide, .tb-tab' },
  'a run that went further elsewhere': { at: 'sync/further', ready: '.overtaken', buttons: '.overtaken button, .tb-bar button, .tb-guide, .tb-tab' },
  menu: { at: 'menus/menu-over-game', ready: 'dialog[open]', buttons: 'dialog .key' },
  'open face, giving up': { at: 'table?others=0&open=3&state=play&bare=1', ready: '.tb-give-up', press: '.tb-give-up', buttons: 'dialog .key' },
  settings: { at: 'menus', then: '#/settings', ready: '.set-list', buttons: '.back, .set-line', scrolls: '.sheet' },
  ...Object.fromEntries(['you', 'cards', 'place', 'sound'].map((page) => [`settings, ${page}`, { at: 'menus', then: `#/settings/${page}`, ready: '.set-page', buttons: '.back, .set-line, .set-page :is(button, label)', scrolls: '.sheet', unlock: 'many' as const }])),
  'settings during a game': { at: 'menus/menu-over-game', ready: 'dialog[open]', press: 'dialog .key:nth-of-type(3)', buttons: 'dialog :is(.key, .set-line)', scrolls: 'dialog', unlock: 'many' },
  ...Object.fromEntries(['cards', 'place', 'sound'].map((page, i) => [`settings during a game, ${page}`, { at: 'menus/menu-over-game', ready: 'dialog[open]', press: ['dialog .key:nth-of-type(3)', `.set-line:nth-child(${i + 1})`], buttons: 'dialog :is(.key, .back, .switch, label)', scrolls: 'dialog', unlock: 'many' as const }])),
  'the only one left': { at: 'menus/stopped', ready: '.stopped', buttons: '.stopped .key', upright: true },
  'watching while away': { at: 'menus/away-arranging', ready: '.watching', buttons: '.watching .key', upright: true },
  'waiting room': { at: 'menus/lobby-host-ready', ready: '.lobby', buttons: '.lobby-foot .key', upright: true },
  'play alone': { ...games, kept: PLAYED },
  'play alone, never played': { ...games, ready: '.game', buttons: '.back, .game' },
  'play alone, open runs': { ...games, kept: { ...PLAYED, ...OPEN_RUNS } },
  'play alone, many open runs and the longest words': { ...games, kept: { ...PLAYED, ...MANY_RUNS } },
  ...Object.fromEntries(['one', 'two', 'open'].flatMap((kind) => [['', PLAYED], [', no records', {}], [', open runs', { ...PLAYED, ...OPEN_RUNS }], [', the longest words', { ...PLAYED, ...MANY_RUNS }]].map(([more, kept]) => [`play alone, ${kind}${more}`, { ...asks(kind), kept: kept as Record<string, unknown> }]))),
  home: { at: 'menus/home-no-server', ready: '.front nav', buttons: '.front nav a, .home-me' },
  'how to play': { at: 'menus', then: '#/how', ready: '.how', buttons: '.how .foot button, .how-foot .key', upright: true },
  'how to play, open face': { at: 'menus', then: '#/how/open', ready: '.how', buttons: '.how .foot button, .how-foot .key', upright: true },
  'how to play, special cards': { at: 'menus', then: '#/how/special', ready: '.how-cards', buttons: '.how .foot .key, .how-foot .key', upright: true },
  invite: { at: 'menus', then: '#/t/K7Q2', ready: '.invite', buttons: '.invite .foot .key', upright: true },
};

let vite: ViteDevServer, url = '';
test.beforeAll(async () => {
  vite = await createServer({ root: fileURLToPath(new URL('../web', import.meta.url)), server: { port: 0, hmr: false }, logLevel: 'error' });
  await vite.listen();
  url = vite.resolvedUrls!.local[0]!;
});
test.afterAll(() => vite?.close());

// Where the names go is in apps/web/test/table.test.ts, which trusts this width: LONGEST_NAME in src/table/layout.ts.
test('the names of the hands are no wider than the room for them', async ({ browser }) => {
  const page = await open(browser, SCREENS.arranging!);
  const room = await page.evaluate(async (file) => ((await import(file)) as { LONGEST_NAME: number }).LONGEST_NAME, `${url}src/table/layout.ts`);
  const widest = await page.evaluate(async (names) => {
    await document.fonts.load("100px 'Jersey 10'");
    const g = document.createElement('canvas').getContext('2d')!;
    g.font = "100px 'Jersey 10'";
    return Math.max(...names.map((name) => g.measureText(name).width / 100));
  }, [...Object.values(en.arrange.made), en.cards.royalFlush]);
  expect(widest).toBeLessThanOrEqual(room);
  expect(widest).toBeGreaterThan(5); // or it is not the right font
  // The marks on the edge, in plates of one width: the letters of three figures, as drawMeter in src/sleeve/meter.ts writes them.
  const mark = await page.evaluate((marks) => {
    const g = document.createElement('canvas').getContext('2d')!;
    return Math.max(...marks.map((m) => { g.font = `${m > 99 ? 16 : 19}px 'Jersey 10'`; return g.measureText(String(m)).width; }));
  }, Object.values(SLEEVE.marks).flatMap((of) => Object.values(of).flat()));
  expect(mark).toBeLessThanOrEqual(24);
  await page.context().close();
});

async function open(browser: Browser, screen: Screen, icon = false): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 393, height: 793 } }), page = await context.newPage();
  if (screen.unlock) await page.addInitScript((xp) => localStorage.setItem('scoop.xp', JSON.stringify({ version: 1, hands: { aaaaaaaa: xp, bbbbbbbb: xp }, told: 1 })), screen.unlock === 'one' ? 100 : 5000);
  if (screen.kept) await page.addInitScript((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, JSON.stringify(value)); }, screen.kept);
  if (screen.room) await page.addInitScript((room) => localStorage.setItem('scoop.settings', JSON.stringify({ room })), screen.room);
  // Chromium cannot pretend to be an installed app, so the rules for one are switched on by hand.
  if (icon) await context.route(/\.css/, async (route) => {
    const response = await route.fetch(), css = await response.text();
    await route.fulfill({ response, body: css.replaceAll('(display-mode: standalone)', '(min-width: 1px)') });
  });
  // Far enough for the longest words, and nothing opens for what the demo adds.
  if (screen.xp && !screen.unlock) await page.addInitScript((xp) => localStorage.setItem('scoop.xp', JSON.stringify({ version: 1, hands: { aaaaaaaa: xp }, told: 99, toldRooms: 99 })), xpFor(12) + 20);
  await page.goto(`${url}#/dev/${screen.at}${screen.xp && !screen.unlock ? '/xp' : ''}`);
  if (screen.then) {
    await page.locator('.sheet').waitFor();
    await page.evaluate((to) => { location.hash = to; }, screen.then);
  }
  await page.locator(screen.ready).first().waitFor({ timeout: 30_000 });
  for (const press of [screen.press ?? []].flat()) await page.locator(press).click();
  return page;
}

/** What is wrong with the buttons, in words. */
async function faults(page: Page, { buttons, still, whole, scrolls, share = false, xp = false, unlock, noReset = false }: Screen, { width, height, top = 0, bottom = 0, side = 0 }: Size): Promise<string[]> {
  return page.evaluate(({ buttons, still, whole, scrolls, share, xp, noReset, roomy, safe, phone, tall }) => {
    const wrong: string[] = [], all = [...document.querySelectorAll<HTMLButtonElement>(buttons)];
    if (!all.length) wrong.push('no buttons');
    if (share) {
      const mine = all.find((e) => e.matches('.share, .st-share'))?.getBoundingClientRect();
      if (!mine) wrong.push('no Share');
      // The letters themselves: the lines they are on are as wide as the page.
      for (const e of document.querySelectorAll('.st-title, .st-points, .st-round, .xp-corner, .result h1, .result header p')) {
        const words = document.createRange();
        words.selectNodeContents(e);
        if (mine && [...words.getClientRects()].some((w) => w.width && mine.left < w.right && w.left < mine.right && mine.top < w.bottom && w.top < mine.bottom)) wrong.push(`Share is over ${e.textContent}`);
      }
    }
    // On a phone they share a bar that does not wrap; on a computer each has a place of its own.
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
      const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
      if (p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5) wrong.push(`${a.textContent} is over ${b.textContent}`);
    }));
    for (const e of all) if (e.scrollWidth > e.clientWidth) wrong.push(`${e.textContent}: too narrow for its words`);
    for (const e of all) {
      if (scrolls) e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2), says = e.textContent || e.getAttribute('aria-label');
      // The lower edge of a button is drawn 4px under it.
      if (r.top < safe.top - 0.5 || r.bottom + 4 > safe.bottom + 0.5 || r.left < safe.left - 0.5 || r.right > safe.right + 0.5) wrong.push(`${says}: ${[r.left, r.top, r.right, r.bottom].map(Math.round)} is outside ${Object.values(safe)}`);
      if (!e.disabled && !e.contains(hit)) wrong.push(`${says}: covered`);
    }
    // On the table: the points and the lines under them end before the first card, and every line has room for its words.
    const written = (e: Element) => { const range = document.createRange(); range.selectNodeContents(e); return range.getBoundingClientRect(); };
    const corner = document.querySelector('.tb-corner'), first = document.querySelector('.tb-key[data-id="b0-0"], .tb-key[data-id="b1-0"]')?.getBoundingClientRect();
    if (corner && !first) wrong.push('no top row');
    if (corner && first) for (const e of corner.children) if (written(e).right > first.left - 2) wrong.push(`${e.textContent} ends at ${written(e).right}, the first card begins at ${first.left}`);
    for (const e of document.querySelectorAll<HTMLElement>('.tb-status')) if (e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight + 6) wrong.push(`${e.textContent}: no room for the line`);
    // Buttons on the table and in the bar cover no card, in the hand or on the board.
    const cards = [...document.querySelectorAll('.tb-key[data-id]')].map((e) => e.getBoundingClientRect());
    for (const e of all.filter((e) => e.closest('.tb') || (tall && e.closest('.overtaken')))) { const r = e.getBoundingClientRect(); if (cards.some((c) => c.left < r.right - 1 && r.left < c.right - 1 && c.top < r.bottom - 1 && r.top < c.bottom - 1)) wrong.push(`${e.textContent || e.getAttribute('aria-label')} covers a card`); }
    // Reset is in the bar on a computer, and everywhere else right under the menu: easy to touch, with a small gap, and over nothing.
    const menu = document.querySelector('.tb-guide[data-menu]')?.getBoundingClientRect(), back = document.querySelector('.tb-back')?.getBoundingClientRect(), inBar = document.querySelector('.tb-reset');
    if (menu && buttons.includes('.tb-guide')) {
      const small = tall || innerHeight < 500;
      if (!!back !== (small && !noReset) || !!inBar !== (!small && !noReset)) wrong.push(`Reset: ${back ? 'under the menu' : ''} ${inBar ? 'in the bar' : ''}`);
      if (menu.width < 43.9 || menu.height < 43.9) wrong.push(`the menu is ${menu.width} by ${menu.height}`);
      if (back) {
        if (back.width < 43.9 || back.height < 43.9) wrong.push(`Reset is ${back.width} by ${back.height}`);
        if (Math.abs(back.left - menu.left) > 0.5 || back.top - menu.bottom < 3.5 || back.top - menu.bottom > 4.5) wrong.push(`Reset is ${back.left - menu.left}, ${back.top - menu.bottom} from the menu`);
        const words = [...document.querySelectorAll('.tb-corner > *, .tb-you > *, .tb-status span')].map(written), boxes = [...document.querySelectorAll('.tb-board, .tb-line, .held button')].map((e) => e.getBoundingClientRect());
        for (const [name, r] of [['the menu', menu], ['Reset', back]] as const) if ([...words, ...boxes].some((w) => w.width && w.left < r.right && r.left < w.right && w.top < r.bottom && r.top < w.bottom)) wrong.push(`${name} covers words`);
      }
    }
    // Special cards run off the bottom, and cover nothing that can be pressed or read. A lifted one may.
    const lines = [...document.querySelectorAll('.held-bar p, .tb-status span')];
    for (const e of document.querySelectorAll('.held button[aria-pressed=false]')) {
      const r = e.getBoundingClientRect(), over = (q: DOMRect) => q.width > 0 && q.left < r.right - 4 && r.left < q.right - 4 && q.top < r.bottom - 4 && r.top < q.bottom - 4;
      if (r.left < -1 || r.top > innerHeight - 60) wrong.push(`a special card is at ${Math.round(r.left)}, ${Math.round(r.top)}`);
      if (cards.some(over)) wrong.push('a special card covers a card');
      for (const q of [...all, ...lines]) if (over(q.getBoundingClientRect())) wrong.push(`a special card covers ${q.textContent}`);
    }
    for (const e of document.querySelectorAll<HTMLElement>('.held-bar p')) if (e.scrollWidth > e.clientWidth) wrong.push(`${e.textContent}: no room for the line`);
    const list = scrolls && document.querySelector(scrolls);
    if (scrolls && !list) wrong.push('nothing to scroll');
    if (list && roomy && list.scrollHeight > list.clientHeight) wrong.push(`scrolls, ${list.scrollHeight} in ${list.clientHeight}`);
    if (list && list.scrollWidth > list.clientWidth) wrong.push('scrolls sideways');
    const seen = whole && document.querySelector(whole);
    if (whole && !seen) wrong.push('nothing to see whole');
    if (seen) {
      if (seen.scrollHeight > seen.clientHeight || seen.scrollWidth > seen.clientWidth) wrong.push(`scrolls, ${seen.scrollWidth} by ${seen.scrollHeight} in ${seen.clientWidth} by ${seen.clientHeight}`);
      for (const e of seen.querySelectorAll('h1, h2, p, .pic, dt, dd, .key, .choice span')) {
        const r = e.getBoundingClientRect(), box = e.parentElement!.getBoundingClientRect();
        if (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < safe.top - 0.5 || r.bottom > safe.bottom + 0.5) wrong.push(`${e.textContent || e.className} sticks out: ${[r.left, r.top, r.right, r.bottom].map(Math.round)} in ${Math.round(box.left)} to ${Math.round(box.right)}`);
      }
      // The records: words and number apart, and both between the edges of the button under them. The letters, not the boxes, which can be too small for them.
      const under = document.querySelector('.asks-end .key')?.getBoundingClientRect(), rows = [...seen.querySelectorAll('.records > div')];
      if (under && rows.length !== 2) wrong.push(`${rows.length} records`);
      const letters = (e: Element) => { const range = document.createRange(); range.selectNodeContents(e.querySelector('[aria-hidden]') ?? e); return range.getBoundingClientRect(); };
      const side = matchMedia('(max-height: 499px)').matches; // there the button is beside them
      for (const row of under ? rows : []) {
        const label = letters(row.querySelector('dt')!), value = letters(row.querySelector('dd')!);
        if (value.left - label.right < 8) wrong.push(`${row.textContent}: ${Math.round(value.left - label.right)} between them`);
        if (side ? value.right > under!.left - 8 : label.left < under!.left || value.right > under!.right) wrong.push(`${row.textContent}: ${Math.round(label.left)} to ${Math.round(value.right)}, the button is ${Math.round(under!.left)} to ${Math.round(under!.right)}`);
      }
      const inside = [...seen.querySelectorAll('.game > *, .records > div > *')].map((e) => [e, e.getBoundingClientRect()] as const);
      inside.forEach(([a, p], i) => inside.slice(i + 1).forEach(([b, q]) => { if (p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5) wrong.push(`${a.textContent || a.className} is over ${b.textContent || b.className}`); }));
    }
    const page = still && document.querySelector(still);
    if (!page) return still ? [...wrong, 'no page'] : wrong;
    if (page.scrollHeight > page.clientHeight) wrong.push(`scrolls, ${page.scrollHeight} in ${page.clientHeight}`);
    // The title is one line, and whatever is on the page is on it whole: a page that ends above a button cuts off what is past its end.
    const edge = page.getBoundingClientRect();
    for (const h1 of page.querySelectorAll('h1')) {
      const words = document.createRange();
      words.selectNodeContents(h1);
      const lines = [...words.getClientRects()].filter((r) => r.width);
      if (new Set(lines.map((r) => Math.round(r.top))).size !== 1) wrong.push(`${h1.textContent}: ${lines.length} lines`);
      if (lines.some((r) => r.right > edge.right || r.left < edge.left)) wrong.push(`${h1.textContent}: wider than the page`);
    }
    const line = page.querySelector('.xp-line');
    if (xp && !line) wrong.push('no line of the experience');
    for (const e of [...page.children, ...(line ? [line, ...line.children] : [])]) {
      const r = e.getBoundingClientRect();
      if (r.width > 1 && (r.bottom > edge.bottom + 0.5 || r.top < edge.top - 0.5 || r.right > edge.right + 0.5)) wrong.push(`${e.className || e.tagName} is cut off: ${Math.round(r.top)} to ${Math.round(r.bottom)}, the page ends at ${Math.round(edge.bottom)}`);
    }
    const boxes = (of: string) => [...page.querySelectorAll(of)].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
    const words = boxes('.bars li, .sum, .numbers, .board, .xp-line');
    for (const e of document.querySelectorAll('.held button[aria-pressed=false]')) { const r = e.getBoundingClientRect(); if (words.some((w) => w.left < r.right - 4 && r.left < w.right - 4 && w.top < r.bottom - 4 && r.top < w.bottom - 4)) wrong.push('a special card covers the page'); }
    if (phone && boxes('.btn').some((b) => words.some((w) => w.left < b.right && b.left < w.right && w.top < b.bottom && b.top < w.bottom))) wrong.push('a button covers something');
    return wrong;
  }, { buttons, still, whole, scrolls, share, noReset, xp: xp && !unlock, roomy: width >= 393 && height >= 768, safe: { left: side, top, right: width - side, bottom: height - bottom }, phone: width < 600, tall: width < height });
}

for (const [name, screen] of Object.entries(SCREENS)) {
  test(`buttons are whole: ${name}`, async ({ browser }) => {
    // Opened twice, in a browser and from its icon. Then the window takes every size.
    await Promise.all([false, true].map(async (icon) => {
      const page = await open(browser, screen, icon), devtools = await page.context().newCDPSession(page);
      for (const [device, size] of Object.entries(SIZES)) {
        const { width, height, top = 0, bottom = 0, side = 0 } = size;
        if (!!size.icon !== icon || (size.table && !screen.buttons.includes('.tb-bar')) || (screen.upright && width > height && height < 500)) continue;
        await page.setViewportSize({ width, height });
        await devtools.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, topMax: top, bottom, bottomMax: bottom, left: side, leftMax: side, right: side, rightMax: side } });
        // Drawn once at this size, or the first look could be at the last one.
        await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
        await expect.poll(() => faults(page, screen, size), { message: `${name} on ${device}`, timeout: 5_000 }).toEqual([]);
        if (!screen.still || width >= 600) continue;
        // And with a line under the title that takes two: none does on these, but one that is changed might.
        const says = page.locator('.solo header p'), was = await says.textContent();
        await says.evaluate((p) => { p.textContent = 'A row beats the one below it, and then some more words. That costs 288.'; });
        expect(await faults(page, screen, size), `${name} on ${device}, two lines under the title`).toEqual([]);
        await says.evaluate((p, was) => { p.textContent = was; }, was);
      }
      await page.context().close();
    }));
  });
}
