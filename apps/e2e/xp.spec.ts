import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import type { FilmTable } from '../web/src/dev/filmNet.ts';
import { en } from '../web/src/text/en.ts';

/** The bar that fills after a hand: once for each gain, without moving anything, and in nobody's way. The table with friends runs in the page (`#/dev/video`). */
const GOOD = '4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd'.split(' '), OTHER = 'Jc Jd 3h 5c 6d 7s 8c 9d 2h 5h 8h 9h Jh'.split(' '); // 18 and 4 points
const PHONE = { width: 390, height: 664 };
const SIZES = { 'a phone': PHONE, 'a short phone': { width: 375, height: 553 }, 'a narrow phone': { width: 360, height: 640 }, 'a phone on its side': { width: 852, height: 393 }, 'a computer': { width: 1280, height: 800 } };

let vite: ViteDevServer, url = '';
test.beforeAll(async () => {
  vite = await createServer({ root: fileURLToPath(new URL('../web', import.meta.url)), server: { port: 0, hmr: false }, logLevel: 'error' });
  await vite.listen();
  url = vite.resolvedUrls!.local[0]!;
});
test.afterAll(() => vite?.close());
/** What happened on the page of a test, for when it fails: the pictures are not always at hand. */
let story: string[] = [], last: Page | null = null;
test.beforeEach(() => { story = []; last = null; });
test.afterEach(async ({}, info) => {
  if (info.status === info.expectedStatus) return;
  console.log(story.join('\n'), '\nOn the page:', await last?.locator('body').innerText().catch(String));
});

/** One picture's worth of what there was to see. */
interface Look { at: number; class: string; says: string; bar: number; /** Where everything on the page is. */ places: string; heard: number; told: string }
type Watched = Window & { looks: Look[]; oscillators: number };

/** The game with these things on the device, and someone who writes down every picture. */
async function open(browser: Browser, kept: Record<string, unknown>, size = PHONE): Promise<Page> {
  const page = (last = await (await browser.newContext({ viewport: size })).newPage());
  page.on('framenavigated', (f) => story.push(`went to ${f.url()}`));
  page.on('pageerror', (e) => story.push(`error: ${e.stack ?? e}`));
  page.on('console', (m) => story.push(`${m.type()}: ${m.text()}`));
  page.on('response', (r) => { if (r.status() >= 400) story.push(`${r.status()} for ${r.url()}`); });
  await page.addInitScript((all) => {
    if (!sessionStorage.getItem('begun')) for (const [key, value] of Object.entries(all)) localStorage.setItem(key, JSON.stringify(value));
    sessionStorage.setItem('begun', '1');
    const w = window as unknown as Watched, make = AudioContext.prototype.createOscillator;
    w.looks = []; w.oscillators = 0;
    AudioContext.prototype.createOscillator = function (this: AudioContext) { w.oscillators++; return make.call(this); };
    const look = () => {
      const line = document.querySelector<HTMLElement>('.xp-line, p.xp-corner'), bar = line?.querySelector<HTMLElement>('.xp-bar i'), page = document.querySelector('.solo .page');
      const says = [...(line?.querySelectorAll('.xp-steady > span') ?? [])].map((e) => e.textContent).join(' ') || (line?.textContent ?? '');
      const places = page ? [...page.children, ...page.querySelectorAll('.xp-line > *, .btn')].map((e) => { const r = e.getBoundingClientRect(); return e.matches('.xp-line > *') ? `${e.className} ${r.left}` : `${e.className} ${[r.left, r.top, r.width, r.height].map(Math.round)}`; }).concat(`${page.scrollWidth - page.clientWidth} ${page.scrollHeight - page.clientHeight}`).join('\n') : '';
      if (line) w.looks.push({ at: performance.now(), class: line.className, says, bar: bar ? parseFloat(bar.style.width) : 0, places, heard: w.oscillators, told: document.querySelector('.xp [role=status], .xp-corner ~ [role=status]')?.textContent ?? '' });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, kept);
  return page;
}
const looks = (page: Page) => page.evaluate(() => (window as unknown as Watched).looks);
const filled = (all: Look[]) => all.filter((l) => l.class.includes('xp-filling'));
const words = (all: Look[]) => all.map((l) => l.says).filter((s, i, list) => s !== list[i - 1]);

const run = (more: object = {}) => ({ version: 1, id: 'r', mode: 'one', cards: 13, done: [], deal: null, bestRunBefore: null, over: false, ...more });
const board = (spots: string[], points: number) => ({ spots, status: 'played', bonuses: [0, points, 0], points });
const deal = (id: string, ...boards: string[][]) => ({ id, dealt: boards.flat(), boards });
const xp = (before: number) => ({ version: 1, hands: { before }, told: 1, toldRooms: 1 });

test('alone: the points first, then the bar, once', async ({ browser }) => {
  const page = await open(browser, { 'scoop.solo.run.one': run({ deal: deal('r-1', GOOD) }), 'scoop.xp': xp(20) });
  await page.goto(`${url}#/alone/one/13`);
  await page.getByRole('button', { name: en.arrange.set, exact: true }).click();
  await page.locator('.result').waitFor();
  expect(await looks(page)).toEqual([]);
  await page.locator('.result.done').waitFor();
  await expect(page.locator('.xp [role=status]')).toHaveText(en.xp.aloud(24, 1, 106));
  await expect(page.locator('.xp-line:not(.xp-filling)')).toBeVisible();
  const all = await looks(page), steps = filled(all);
  expect(words(all).length).toBeGreaterThan(5);
  expect([steps[0]!.says, all.at(-1)!.says]).toEqual(['+0 XP Level 1, 130 to go', '+24 XP Level 1, 106 to go']);
  expect([steps[0]!.bar, all.at(-1)!.bar]).toEqual([13, 29]);
  expect(steps.every((l, i) => !i || l.bar >= steps[i - 1]!.bar)).toBe(true);
  expect(steps.at(-1)!.heard).toBeGreaterThan(steps[0]!.heard);
  expect(new Set(all.map((l) => l.told).filter(Boolean)).size).toBe(1);

  await page.reload();
  await page.locator('.result.done .xp-line').waitFor();
  await page.waitForTimeout(1200);
  expect(words(await looks(page))).toEqual(['+24 XP Level 1, 106 to go']);
});

test('going on does not wait for it, and what a level opened is not lost', async ({ browser }) => {
  const page = await open(browser, { 'scoop.solo.run.one': run({ deal: deal('r-1', GOOD) }), 'scoop.xp': xp(140) });
  await page.goto(`${url}#/alone/one/13`);
  await page.getByRole('button', { name: en.arrange.set, exact: true }).click();
  await page.locator('.xp-filling').waitFor();
  await page.getByRole('button', { name: en.solo.next.one }).click();
  await page.locator('.tb-bar').waitFor();
  expect(await page.evaluate(() => [localStorage.getItem('scoop.xp.new'), JSON.parse(localStorage.getItem('scoop.xp')!).told])).toEqual(['[]', 1]);
  expect(await page.locator('.xp').count()).toBe(0);
});

for (const [mode, name] of [['one', 'a short phone'], ['one', 'a narrow phone'], ['one', 'a phone on its side'], ['one', 'a computer'], ['two', 'a phone'], ['two', 'a short phone'], ['two', 'a phone on its side']] as const) test(`a new level moves nothing: ${mode}, ${name}`, async ({ browser }) => {
  const size = SIZES[name];
  const done = [{ id: 'r-1', dealt: mode === 'one' ? GOOD : [...GOOD, ...OTHER], boards: mode === 'one' ? [board(GOOD, 18)] : [board(GOOD, 18), board(OTHER, 4)], points: mode === 'one' ? 18 : 22, bestBefore: 30 }];
  const page = await open(browser, { [`scoop.solo.run.${mode}`]: run({ mode, done }), 'scoop.xp': xp(140) }, size);
  await page.goto(`${url}#/alone/${mode}/13`);
  await page.locator('.xp-news:not(.xp-hidden)').waitFor();
  const all = await looks(page), after = await page.evaluate(() => [...document.querySelectorAll('.solo .page > *')].map((e) => { const r = e.getBoundingClientRect(); return `${e.className} ${[r.left, r.top, r.width, r.height].map(Math.round)}`; }));
  expect(new Set(all.map((l) => l.places)).size, [...new Set(all.map((l) => l.places))].join('\n\n')).toBe(1);
  // The same once the news is there.
  for (const place of after.filter((p) => !p.startsWith('xp'))) expect(all[0]!.places).toContain(place);
  expect(all[0]!.places.endsWith('0 0')).toBe(true);
  const up = all.findIndex((l) => l.class.includes('xp-up'));
  expect(all[up]).toMatchObject({ bar: 100 });
  expect(all[up]!.says).toContain(en.xp.level(2));
  expect(all.slice(up).some((l) => l.bar === 0)).toBe(true);
  expect(all.at(-1)!.says).toBe(mode === 'one' ? '+24 XP Level 2, 211 to go' : '+41 XP Level 2, 194 to go');
  await page.context().close();
});

test('less motion: only the end', async ({ browser }) => {
  const page = await open(browser, { 'scoop.solo.run.one': run({ deal: deal('r-1', GOOD) }), 'scoop.xp': xp(20), 'scoop.settings': { lessMotion: true } });
  await page.goto(`${url}#/alone/one/13`);
  await page.getByRole('button', { name: en.arrange.set, exact: true }).click();
  await page.locator('.xp-line').waitFor();
  await page.waitForTimeout(800);
  expect(words(await looks(page))).toEqual(['+24 XP Level 1, 106 to go']);
  await expect(page.locator('.xp [role=status]')).toHaveText(en.xp.aloud(24, 1, 106));
});

test('the end of a run says what it gave, and does not play it again', async ({ browser }) => {
  const done = Array.from({ length: 8 }, (_, i) => ({ id: `r-${i}`, dealt: GOOD, boards: [board(GOOD, 18)], points: 18, bestBefore: 30 }));
  const page = await open(browser, { 'scoop.solo.run.one': run({ done, over: true }) });
  await page.goto(`${url}#/alone/one/13`);
  await page.locator('.xp-news:not(.xp-hidden)').waitFor(); // level 2, which nobody has heard of yet
  await page.reload();
  await page.locator('.run-end.done .xp-line').waitFor();
  await page.waitForTimeout(1000);
  expect(words(await looks(page))).toEqual(['192 XP this run Level 2, 183 to go']);
});

for (const wins of [true, false]) test(`with friends: the last round, then a match ${wins ? 'won' : 'lost'}`, async ({ browser }) => {
  const film: FilmTable = { seed: 26, settings: { rounds: 5, clock: 60, seats: 2, bonuses: true, cards: 13, open: false, turn: 30 }, round: 5, totals: wins ? [200, -200] : [-200, 200], me: { name: 'Igor', face: 'you' }, friends: [{ name: 'Rafa', face: 'rafa', pace: 1 }] };
  const page = await open(browser, { video: film, 'scoop.player': { name: 'Igor', face: 'you' }, 'scoop.tables': ['K7Q2'], 'scoop.xp': xp(20) }, SIZES['a computer']);
  await page.goto(`${url}#/dev/video`);
  await page.locator('.home-title').waitFor();
  await page.evaluate(() => { location.hash = '#/t/K7Q2'; });
  await page.getByRole('button', { name: en.arrange.fill }).click();
  await page.getByRole('button', { name: en.arrange.set, exact: true }).click();
  await page.locator('.xp-corner.xp-filling').waitFor({ timeout: 60_000 });
  await page.locator('.xp-corner:not(.xp-filling)').waitFor();
  await page.waitForTimeout(100); // the first picture without it is written down too
  const round = await looks(page);
  expect(filled(round)[0]).toMatchObject({ says: '+0 XPLevel 1', bar: 13 });
  expect(round.at(-1)!.bar).toBeGreaterThan(13);
  await page.evaluate(() => { (window as unknown as Watched).looks = []; });
  await page.getByRole('button', { name: en.standings.toPodium }).click();
  await page.getByRole('button', { name: en.standings.playAgain }).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2500);
  const all = (await looks(page)).filter((l) => l.at > round.at(-1)!.at && !words(round).includes(l.says));
  if (wins) {
    expect(filled(all).length).toBeGreaterThan(5);
    expect(all.at(-1)!.says).toContain('+50 XP');
  } else expect(all).toEqual([]);
});
