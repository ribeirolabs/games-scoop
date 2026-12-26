import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Page } from '@playwright/test';
import { parseCards, type Card } from 'poker-hands';
import { preview, type PreviewServer } from 'vite';
import { en } from '../web/src/text/en.ts';

/** Special cards in a run alone, in the built game and without a network: winning, holding, playing, a third one, and trying again. */
let site: PreviewServer, url = '';
test.beforeAll(async () => {
  site = await preview({ root: fileURLToPath(new URL('../web', import.meta.url)), preview: { port: 0 }, logLevel: 'error' });
  url = site.resolvedUrls!.local[0]!;
});
test.afterAll(() => site?.close());

const KEY = 'scoop.solo.run.sleeve.15', t = en.sleeve;
/** 18 points, and the same cards as a foul. */
const GOOD = parseCards('4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd'), FOUL = parseCards('Ks Kh Kd Ts Th Td 7c 7h 4c 4s 2c Qs Qd'), DEALT = [...GOOD, ...parseCards('3h 5d')];
interface Kept {
  done: { points: number; dealt: Card[] }[];
  deal: { dealt: Card[]; boards: (Card | null)[][]; out?: Card[]; again?: number; double?: boolean } | null;
  sleeve: { held: string[]; passed: number; more: boolean; win: { offered: (string | null)[]; picked: number | null } | null };
}
const kept = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY) as Promise<Kept>;
const change = (page: Page, what: Partial<Kept['sleeve']>) => page.evaluate(([key, what]) => { const run = JSON.parse(localStorage.getItem(key)!); localStorage.setItem(key, JSON.stringify({ ...run, sleeve: { ...run.sleeve, ...what } })); }, [KEY, what] as const);
const counted = (page: Page) => page.evaluate(() => [Object.values(JSON.parse(localStorage.getItem('scoop.xp') ?? '{"hands":{}}').hands), JSON.parse(localStorage.getItem('scoop.solo.records.sleeve.15') ?? 'null')]);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const held = (page: Page) => page.locator('.held button'), special = (page: Page, card: string) => page.locator(`.held [data-card="${card}"]`);
const faceDown = (page: Page, n: number) => button(page, t.aloud.picked(n, 3));

/** Opens a run with `points` made, and a hand on the table that lies on `board`. */
async function open(page: Page, { points = [3], held = [], passed = 0, board = Array(13).fill(null) }: { points?: number[]; held?: string[]; passed?: number; board?: (Card | null)[] } = {}): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(String(e)));
  const done = points.map((p, i) => ({ id: `test-${i + 1}`, dealt: DEALT, boards: [{ spots: GOOD, status: 'played', bonuses: [0, 0, p], points: p }], points: p, bestBefore: null }));
  const run = { version: 1, id: 'test', mode: 'sleeve', cards: 15, done, deal: { id: 'test-now', dealt: DEALT, boards: [board] }, bestRunBefore: null, over: false, sleeve: { step: 5, held, passed, more: false, win: null } };
  await page.addInitScript(([key, run]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, run); }, [KEY, JSON.stringify(run)] as const);
  await page.goto(`${url}#/alone/sleeve/15`);
  await expect(page.locator('.tb-key[data-id="b0-0"][aria-disabled="false"]')).toBeAttached();
  return problems;
}
/** Sets the hand on the table and waits for its result. */
async function set(page: Page): Promise<void> {
  await page.getByRole('button', { name: en.arrange.set, exact: true }).click();
  await expect(page.locator('.result.done')).toBeVisible();
}
const tapCard = async (page: Page, i: number) => { const b = (await page.locator(`.tb-key[data-id="h${i}"]`).boundingBox())!; await page.touchscreen.tap(b.x + 12, b.y + b.height / 2); };

const { defaultBrowserType: _, ...iphone } = devices['iPhone 13'];
test.describe('on a phone', () => {
  test.use(iphone);

  test('wins one at the first mark, holds it, swaps with it, and closing the app changes nothing', async ({ page }) => {
    const problems = await open(page, { board: GOOD });
    await expect(held(page)).toHaveCount(0);
    await set(page);
    await button(page, en.solo.next.one).tap();

    // What the three cards are is kept before one can be picked.
    await expect(faceDown(page, 3)).toBeVisible();
    const first = (await kept(page)).sleeve.win!;
    // Home and back, without closing the app: the points already stand past the mark.
    await page.evaluate(() => { location.hash = '#/'; });
    await expect(page.locator('.sleeve-win')).toHaveCount(0);
    await page.evaluate(() => { location.hash = '#/alone/sleeve/15'; });
    await expect(faceDown(page, 3)).toBeVisible();
    expect([first.offered.length, first.offered.filter((c) => c === null).length, new Set(first.offered).size, first.picked]).toEqual([3, 1, 3, null]);
    await page.reload();
    await expect(faceDown(page, 3)).toBeVisible();
    expect((await kept(page)).sleeve.win).toEqual(first);

    // From here on it is known what they are.
    await change(page, { win: { offered: ['change', null, 'look'], picked: null } });
    await page.reload();
    await faceDown(page, 1).tap();
    expect((await kept(page)).sleeve.win).toEqual({ offered: ['change', null, 'look'], picked: 0 });
    // Closed on the card that just turned over: no other pick.
    await page.reload();
    await expect(page.locator('.sleeve-win')).toBeVisible();
    await expect(faceDown(page, 1)).toHaveCount(0);

    // It goes on by itself. The card is in the corner, and the hand is dealt.
    await expect(special(page, 'change')).toBeVisible();
    await expect(page.locator('.tb-key[data-id="h14"][aria-disabled="false"]')).toBeAttached();
    expect((await kept(page)).sleeve).toMatchObject({ held: ['change'], passed: 1, win: null });

    // Up, and down again: nothing is spent.
    await special(page, 'change').tap();
    await expect(page.locator('.tb-status')).toHaveText(t.line.swap(t.cards.change.name, 3));
    await expect(button(page, t.swap(0))).toBeDisabled();
    await special(page, 'change').tap();
    await expect(button(page, en.arrange.fill)).toBeVisible();

    await special(page, 'change').tap();
    for (const i of [0, 3, 9, 14]) await tapCard(page, i); // the fourth is one too many
    await expect(page.locator('.tb-key[aria-pressed="true"]')).toHaveCount(3);
    await tapCard(page, 3);
    const before = (await kept(page)).deal!.dealt;
    await button(page, t.swap(2)).tap();
    const after = (await kept(page)).deal!;
    expect(after.dealt.filter((c) => !before.includes(c))).toHaveLength(2);
    expect(after.dealt).toHaveLength(15);
    expect(after.out).toEqual(before.filter((c) => !after.dealt.includes(c)));
    await expect(held(page)).toHaveCount(0);
    // Closed before the new cards were seen.
    await page.reload();
    await expect(page.locator('.tb-key[data-id="h14"]')).toBeAttached();
    expect((await kept(page)).deal!.dealt).toEqual(after.dealt);
    expect(problems).toEqual([]);
  });

  test('a third one: two are kept, and the one to go can be changed', async ({ page }) => {
    const problems = await open(page, { board: GOOD, held: ['doubt', 'sweep'] });
    await set(page);
    await button(page, en.solo.next.one).tap();
    await expect(faceDown(page, 1)).toBeVisible();
    await change(page, { win: { offered: ['more', null, 'look'], picked: null } });
    await page.reload();
    await faceDown(page, 1).tap();
    const choice = (card: keyof typeof t.cards) => page.locator('.sleeve-win').getByRole('button', { name: t.aloud.won(t.cards[card].name, t.cards[card].does) });
    await expect(choice('sweep')).toBeVisible();
    await expect(button(page, t.throwAway)).toHaveCount(0);
    await choice('sweep').tap();
    await choice('doubt').tap();
    expect((await kept(page)).sleeve.held).toEqual(['doubt', 'sweep']);
    await button(page, t.throwAway).tap();
    await expect(special(page, 'more')).toBeVisible();
    expect((await kept(page)).sleeve.held).toEqual(['sweep', 'more']);

    // Played now, it makes the next hand larger.
    await expect(page.locator('.tb-key[data-id="h14"][aria-disabled="false"]')).toBeAttached();
    await special(page, 'more').tap();
    await button(page, t.play).tap();
    expect((await kept(page)).sleeve).toMatchObject({ held: ['sweep'], more: true });
    await button(page, en.arrange.fill).tap();
    await set(page);
    await button(page, en.solo.next.one).tap();
    while (!(await kept(page)).deal) { // another mark may have been passed
      if (await faceDown(page, 1).isVisible()) await faceDown(page, 1).tap();
      if (await choice('sweep').isVisible()) { await choice('sweep').tap(); await button(page, t.throwAway).tap(); }
      await page.waitForTimeout(100);
    }
    expect((await kept(page)).deal!.dealt).toHaveLength(17);
    expect(problems).toEqual([]);
  });

  test('tries again after a foul: the same cards, and the new result is the only one that counts', async ({ page }) => {
    const problems = await open(page, { board: FOUL, held: ['doubt'], points: [3, 4] });
    const [before] = await counted(page);
    await set(page);
    await expect(page.locator('.result h1')).toHaveText(en.solo.foul);
    expect(await counted(page)).toEqual([before, null]);
    await special(page, 'doubt').tap();
    await button(page, t.again).tap();
    await expect(page.locator('.tb-key[data-id="h14"][aria-disabled="false"]')).toBeAttached();
    expect(await kept(page)).toMatchObject({ done: { length: 2 }, deal: { dealt: DEALT, again: 1 }, sleeve: { held: [] } });
    await expect(held(page)).toHaveCount(0);
    await button(page, en.arrange.fill).tap();
    await set(page);
    const { done } = await kept(page);
    expect(done).toHaveLength(3);
    const [xp, records] = (await counted(page)) as [number[], { bestHand: number }];
    expect(xp).toHaveLength((before as number[]).length + 1);
    expect(records.bestHand).toBe(done[2]!.points);
    expect(problems).toEqual([]);
  });
});

test('with the keyboard and less motion: Double or nothing before the first card, and a blank', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await open(page, { held: ['double'] });
  await special(page, 'double').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.tb-status')).toHaveText(t.playLine.double(t.cards.double.name, 10));
  await button(page, t.play).press('Enter');
  await expect(page.locator('.tb-status')).toContainText(t.counts);
  await button(page, en.arrange.fill).press('Enter');
  await set(page);
  const { points } = (await kept(page)).done.at(-1)!;
  expect(points === -10 || points % 2 === 0).toBe(true);
  // As if it had passed the mark.
  await page.evaluate((key) => { const run = JSON.parse(localStorage.getItem(key)!); run.sleeve = { ...run.sleeve, passed: 1, win: { offered: [null, 'look', 'doubt'], picked: null } }; localStorage.setItem(key, JSON.stringify(run)); }, KEY);
  await page.reload();
  await faceDown(page, 1).press('Enter');
  await expect(page.locator('.sleeve-win [role=status]')).toContainText(t.blank.does);
  await button(page, t.goOn).press('Enter');
  await expect(page.locator('.tb-key[data-id="h14"][aria-disabled="false"]')).toBeAttached();
  expect((await kept(page)).sleeve).toMatchObject({ held: [], win: null });
  expect(problems).toEqual([]);
});

test('a card met for the first time stays long enough to read, and after that goes on sooner', async ({ page }) => {
  await open(page);
  /** From the tap until the hand is dealt, ms. */
  const read = async (offered: (string | null)[]) => {
    await page.evaluate(([key, offered]) => { const run = JSON.parse(localStorage.getItem(key)!); run.deal = null; run.sleeve = { ...run.sleeve, held: [], passed: 1, win: { offered, picked: null } }; localStorage.setItem(key, JSON.stringify(run)); }, [KEY, offered] as const);
    await page.reload();
    await faceDown(page, 1).click();
    const from = Date.now();
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)!).deal, KEY);
    return Date.now() - from;
  };
  expect(await read(['loose', 'double', null])).toBeGreaterThan(2600);
  expect(await read(['loose', 'double', null])).toBeLessThan(2600);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('scoop.solo.met')!))).toEqual(['loose']); // not the ones beside it
  expect(await read(['double', 'loose', null])).toBeGreaterThan(2600);
});

test('Play alone: with or without them, remembered, each with its own run', async ({ page }) => {
  await page.goto(`${url}#/alone`);
  const one = page.getByRole('dialog', { name: en.menus.alone.one }), special = one.getByRole('radio', { name: en.menus.alone.special }), plain = one.getByRole('radio', { name: en.menus.alone.plain }), open = () => page.locator('.game[data-game=one]').click();
  await open();
  await expect(plain).toBeChecked();
  await special.check();
  await one.locator('.key').click();
  await expect(page).toHaveURL(/#\/alone\/sleeve\/15$/);
  await expect(page.locator('.tb-key[data-id="h14"]')).toBeAttached();
  await page.goto(`${url}#/alone`);
  await open();
  await expect(special).toBeChecked();
  await expect(one.locator('.key')).toHaveText(en.menus.alone.carryOnAt('hand 1/10'));
  await plain.check();
  await expect(one.locator('.key')).toHaveText(en.menus.alone.start);
});
