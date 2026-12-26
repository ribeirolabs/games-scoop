import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Page } from '@playwright/test';
import { DECK, parseCards, suitOf, valueOf, type Card } from 'poker-hands';
import { preview, type PreviewServer } from 'vite';
import saved from '../web/test/open-saved.json' with { type: 'json' };
import { en } from '../web/src/text/en.ts';

/** Open face, alone, in the built game and without a network: fingers for the first hand, the keyboard after that. */
let site: PreviewServer, url = '';
test.beforeAll(async () => {
  site = await preview({ root: fileURLToPath(new URL('../web', import.meta.url)), preview: { port: 0 }, logLevel: 'error' });
  url = site.resolvedUrls!.local[0]!;
});
test.afterAll(() => site?.close());

const KEY = 'scoop.solo.run.open.17', t = en.open;
/** Queens on top, 13 points, and no foul. */
const BOARD = parseCards('Qc Qs 2c 5h 5d 8c 9d 9h Ks Kh Kd 4s 4d');
/** The spots of each turn, and then the cards nobody wants. */
const TURNS = [[8, 9, 3, 4, 0], [10, 1], [5, 11], [12, 6], [7, 2]];
const OUT = DECK.filter((c) => !BOARD.includes(c)).slice(0, 4), DEALT = TURNS.flatMap((spots, i) => [...spots.map((s) => BOARD[s]!), ...(i ? [OUT[i - 1]!] : [])]);

const spoken = (card: Card) => en.arrange.aloud.card(en.cards.rank[valueOf(card)] ?? String(valueOf(card)), en.arrange.aloud.suits[suitOf(card)]);
const inHand = (page: Page) => page.locator('.tb-key[data-id^="h"]'), spot = (page: Page, i: number) => page.locator(`.tb-key[data-id="b0-${i}"]`);
const card = (page: Page, one: Card) => page.locator(`.tb-key[data-id^="h"][aria-label="${spoken(one)}"]`);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const kept = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY) as Promise<{ done: { points: number; dealt: Card[] }[]; deal: { turn: number; dealt: Card[]; boards: (Card | null)[][] } | null }>;
const ready = (page: Page) => expect(page.locator('.tb-key[data-id="h0"][aria-disabled="false"]')).toBeAttached();
type Locator = ReturnType<Page['locator']>;
const middle = async (at: Locator) => { const b = (await at.boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };

async function open(page: Page): Promise<void> {
  const run = { version: 1, id: 'test', mode: 'open', cards: 17, done: [], deal: { id: 'test-1', dealt: DEALT, boards: [Array(13).fill(null)], turn: 0 }, bestRunBefore: null, over: false };
  await page.addInitScript(([key, run]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, run); }, [KEY, JSON.stringify(run)] as const);
  await page.goto(`${url}#/alone/open`);
  await ready(page);
}

const { defaultBrowserType: _, ...iphone } = devices['iPhone 13'];
test.describe('on a phone', () => {
  test.use(iphone);

  test('five turns by touch: placed cards stay, the last one goes out, and queens open Fantasyland', async ({ page, context }) => {
    test.setTimeout(120_000);
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(String(e)));
    const touch = async (at: Locator) => page.touchscreen.tap(...(await middle(at)));
    const cdp = await context.newCDPSession(page);
    const hold = async (at: Locator) => {
      const [x, y] = await middle(at);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await page.waitForTimeout(900);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await open(page);
    await context.setOffline(true);

    for (const [turn, spots] of TURNS.entries()) {
      await expect(inHand(page)).toHaveCount(turn ? 3 : 5);
      await expect(page.locator('.tb-status')).toContainText(t.turn(turn + 1, turn ? 5 : null));
      const set = button(page, t.set(spots.length));
      if (turn === 1) {
        // A placed card does not come up again, and holding the hand does nothing.
        await touch(spot(page, 8));
        await expect(spot(page, 8)).toHaveAttribute('aria-pressed', 'false');
        await hold(inHand(page).first());
        await expect(inHand(page)).toHaveCount(3);
        // All three down is one too many.
        for (let i = 0; i < 3; i++) await touch(inHand(page).nth(i));
        await touch(spot(page, 11));
        await expect(page.locator('.tb-status')).toContainText(t.tooMany(1));
        await expect(set).toBeDisabled();
        // Holding the table does nothing. The button under the menu takes back this turn's cards, and only those.
        await hold(spot(page, 3));
        await expect(page.getByRole('heading', { name: t.askReset })).toHaveCount(0);
        await expect(inHand(page)).toHaveCount(0);
        await button(page, t.takeBack).tap();
        await expect(page.getByRole('heading', { name: t.askReset })).toBeVisible();
        await page.locator('.tb-ask .tb-yes').tap();
        await expect(inHand(page)).toHaveCount(3);
        await expect(spot(page, 8)).toHaveAttribute('aria-label', new RegExp(`${spoken(BOARD[8]!)}$`));
        await page.waitForTimeout(700); // they are back in the hand
      }
      for (const [n, i] of spots.entries()) {
        // Three of the first five would do, and until then the same button fills. In a turn that would choose the discard, so it waits.
        if (turn) await expect(set).toBeDisabled();
        else await expect(button(page, n < 3 ? en.arrange.fill : t.set(5))).toBeEnabled();
        await touch(card(page, BOARD[i]!));
        await touch(spot(page, i));
        await expect(spot(page, i)).toHaveAttribute('aria-label', new RegExp(`${spoken(BOARD[i]!)}$`));
        await page.waitForTimeout(250); // it has landed
      }
      await set.tap();
      if (turn < 4) {
        await ready(page);
        expect((await kept(page)).deal!.turn).toBe(turn + 1);
      }
    }
    await page.locator('.result.done').waitFor();
    await expect(page.locator('.fantasy')).toContainText(t.fantasyland);
    await expect(page.locator('.most')).not.toContainText(en.solo.most);
    expect((await kept(page)).done).toMatchObject([{ points: 13 }]);
    expect(JSON.parse((await page.evaluate(() => localStorage.getItem('scoop.solo.records.17')))!)).toMatchObject({ one: { bestHand: null }, open: { bestHand: 13 } });

    await button(page, en.solo.next.one).tap();
    await ready(page);
    await expect(inHand(page)).toHaveCount(14);
    await expect(page.locator('.tb-status')).toContainText(t.fantasyland);
    await button(page, en.arrange.fill).tap();
    await expect(button(page, en.arrange.set)).toBeEnabled();
    await expect(inHand(page)).toHaveCount(1);
    await button(page, en.arrange.set).tap();
    await page.locator('.result.done').waitFor();
    expect((await kept(page)).done).toHaveLength(2);
    expect(problems).toEqual([]);
  });
});

test('on a computer: the keyboard goes along to the next cards, and a reload changes nothing', async ({ page }) => {
  await open(page);
  for (const i of TURNS[0]!) { await card(page, BOARD[i]!).press('Enter'); await spot(page, i).press('Enter'); }
  await expect(button(page, en.arrange.fill)).toHaveCount(0); // it says Set cards now
  await button(page, t.set(5)).press('Enter');
  await ready(page);
  await expect(inHand(page).first()).toBeFocused();
  await expect(page.locator('.tb-status').first()).toContainText(t.turn(2, 5));
  // One card down, then a reload: the same cards, the same place, and those of the first turn still fixed.
  await card(page, BOARD[10]!).press('Enter');
  await spot(page, 10).press('Enter');
  await page.reload();
  await ready(page);
  await expect(inHand(page)).toHaveCount(2);
  await expect(spot(page, 10)).toHaveAttribute('aria-label', `Bottom 3, ${spoken(BOARD[10]!)}`);
  await expect(spot(page, 8)).toHaveAttribute('aria-label', `Bottom 1, ${t.stays(spoken(BOARD[8]!))}`);
  await button(page, t.takeBack).click();
  await page.locator('.tb-ask .tb-yes').click();
  await expect(inHand(page)).toHaveCount(3);
  await expect(spot(page, 9)).toHaveAttribute('aria-label', `Bottom 2, ${t.stays(spoken(BOARD[9]!))}`);
});

test('two of the first five thrown away: two of three in every turn, a sixth one, and a hand can be given up', async ({ page }) => {
  await open(page);
  for (const i of [8, 9, 3]) { await card(page, BOARD[i]!).press('Enter'); await spot(page, i).press('Enter'); }
  await expect(page.locator('.tb-status').first()).toContainText(t.ready(2));
  await button(page, t.set(5)).click();
  await expect(inHand(page)).toHaveCount(3);
  await ready(page);
  const status = page.locator('.tb-status').first(), put = async (n: number) => {
    for (; n; n--) {
      const free = (await kept(page)).deal!.boards[0]!.lastIndexOf(null);
      await page.locator('.tb-key[data-id="h0"]').press('Enter');
      await spot(page, free).press('Enter');
      await expect(spot(page, free)).not.toHaveAttribute('aria-label', /empty/);
    }
  };
  for (let turn = 2; turn <= 5; turn++) {
    await expect(status).toContainText(`${t.turn(turn, 6)} ${t.asks(2, 2, 3)}`);
    // Three down is one too many, always, and the button does not fill.
    await expect(button(page, en.arrange.fill)).toHaveCount(0);
    if (turn === 2) {
      await put(3);
      await expect(status).toContainText(t.tooMany(1));
      await expect(button(page, t.set(2))).toBeDisabled();
      await button(page, t.takeBack).click();
      await page.locator('.tb-ask .tb-yes').click();
    }
    await put(2);
    await button(page, t.set(2)).click();
    await expect.poll(async () => (await kept(page)).deal!.turn).toBe(turn);
    await ready(page);
  }
  // The extra turn. Its cards were kept before they were seen, so closing the app changes nothing.
  const { dealt } = (await kept(page)).deal!;
  expect([dealt.slice(0, 17), new Set(dealt).size]).toEqual([DEALT, 20]);
  await page.reload();
  await ready(page);
  expect((await kept(page)).deal!.dealt).toEqual(dealt);
  await expect(status).toContainText(`${t.turn(6, 6)} ${t.asks(2, 2, 3)}`);
  await put(2);
  await button(page, en.arrange.set).or(button(page, t.set(2))).click();
  await page.locator('.result.done').waitFor();
  expect((await kept(page)).done).toHaveLength(1);
  await button(page, en.solo.next.one).click();
  await ready(page);
  // The menu has its heading, and nothing about giving up: that has one place.
  await button(page, en.menus.game.menu).click();
  await expect(page.getByRole('heading', { name: `${en.menus.alone.openFace}. ${en.solo.heading.one(2, 10)}`, exact: true })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: t.giveUp })).toHaveCount(0);
  await button(page, en.menus.game.goOn).click();
  // It asks, and says what it is. Playing on, Escape and a click beside it change nothing.
  const asks = page.getByRole('dialog', { name: t.askGiveUp }), giveUp = page.locator('.tb-give-up');
  for (const no of [() => button(page, t.playOn).click(), () => page.keyboard.press('Escape'), () => page.mouse.click(5, 5)]) {
    await giveUp.click();
    await expect(asks.getByText(t.giveUpSay)).toBeVisible();
    await expect(button(page, t.playOn)).toBeFocused();
    await no();
    await expect(asks).toHaveCount(0);
  }
  await expect(giveUp).toBeFocused();
  expect((await kept(page)).done).toHaveLength(1);
  await giveUp.click();
  await asks.getByRole('button', { name: t.giveUp }).click();
  await page.locator('.result.done').waitFor();
  await expect(page.getByText(t.gaveUpWhy).first()).toBeVisible();
  expect((await kept(page)).done[1]).toMatchObject({ points: 0 });
  await button(page, en.solo.next.one).click();
  await ready(page);
  await expect(inHand(page)).toHaveCount(5);
});

test('a hand saved when three could go down, with the whole board full: one comes back, and an extra turn ends it', async ({ page }) => {
  const old = saved['the whole board full with a last turn of three, not set yet'];
  await page.addInitScript(([key, run]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, run); }, [KEY, JSON.stringify(old)] as const);
  await page.goto(`${url}#/alone/open`);
  const status = page.locator('.tb-status').first();
  await expect(status).toContainText(`${t.turn(5, 6)} ${t.tooMany(1)}`);
  const last = old.deal.boards[0]!.findIndex((c) => c === old.deal.dealt.at(-1));
  await spot(page, last).press('Enter');
  await page.locator('.tb-key[data-id="back"]').press('Enter');
  await button(page, t.set(2)).click();
  await expect(status).toContainText(`${t.turn(6, 6)} ${t.asks(1, 1, 3)}`);
  await ready(page);
  await page.locator('.tb-key[data-id="h0"]').press('Enter');
  await spot(page, last).press('Enter');
  await button(page, t.set(1)).click();
  await page.locator('.result.done').waitFor();
  expect((await kept(page)).done).toMatchObject([{ dealt: { length: 20 } }]);
});
