import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { en } from '../web/src/text/en.ts';

/** The buttons of the arranging table, by touch and by keyboard. Where they stand is in `fit.spec.ts`. */
let vite: ViteDevServer, url = '';
test.beforeAll(async () => {
  vite = await createServer({ root: fileURLToPath(new URL('../web', import.meta.url)), server: { port: 0, hmr: false }, logLevel: 'error' });
  await vite.listen();
  url = vite.resolvedUrls!.local[0]!;
});
test.afterAll(() => vite?.close());

const t = en.arrange, hand = (page: Page) => page.locator('.tb-key[data-id^="h"]');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function open(page: Page, at: string) {
  await page.goto(`${url}#/dev/table?${at}&bare=1`);
  await expect(hand(page).first()).toHaveAttribute('aria-disabled', 'false');
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 393, height: 793 }, hasTouch: true, isMobile: true });

  test('the lit sort key is how the hand lies', async ({ page }) => {
    await open(page, 'others=0&state=deal&cards=15');
    const suit = button(page, t.bySuit), rank = button(page, t.byRank), lit = async () => [await suit.getAttribute('aria-pressed'), await rank.getAttribute('aria-pressed')];
    expect(await lit()).toEqual(['false', 'false']); // just dealt
    await rank.tap();
    expect(await lit()).toEqual(['false', 'true']);
    const suits = () => hand(page).evaluateAll((all) => new Set(all.map((k, i) => { const of = (e: Element) => e.getAttribute('aria-label')!.split(' of ')[1]; return i && of(k) === of(all[i - 1]!) ? '' : `${i} ${of(k)}`; }).filter(Boolean)).size);
    expect(await suits()).toBeGreaterThan(4);
    await suit.tap();
    expect(await lit()).toEqual(['true', 'false']);
    expect(await suits()).toBeLessThanOrEqual(4); // each suit together
  });

  test('one button fills, waits while the cards land, and then sets', async ({ page }) => {
    await open(page, 'others=0&state=deal&cards=17');
    await expect(button(page, t.set)).toHaveCount(0);
    const at = (await button(page, t.fill).boundingBox())!, x = at.x + at.width / 2, y = at.y + at.height / 2;
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y); // twice, as a nervous finger does
    await expect(button(page, t.set)).toBeEnabled();
    await expect(hand(page)).toHaveCount(4);
    expect(await button(page, t.set).boundingBox()).toEqual(at);
    await expect(page.locator('.tb-status')).toHaveText(t.allPlaced(4));
    await button(page, t.set).tap();
    await expect(hand(page)).toHaveCount(0);
  });
});

/** A long finger, or a long press of the mouse. */
async function hold(page: Page, x: number, y: number, touch: boolean) {
  const cdp = await page.context().newCDPSession(page);
  if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  else { await page.mouse.move(x, y); await page.mouse.down(); }
  await page.waitForTimeout(1500);
  if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await page.mouse.up();
}
const question = (page: Page) => page.getByRole('alertdialog');

for (const [device, use, touch] of [['a phone', { viewport: { width: 393, height: 793 }, hasTouch: true, isMobile: true }, true], ['a phone on its side', { viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true }, true], ['a computer', { viewport: { width: 1280, height: 800 } }, false]] as const) test.describe(`reset on ${device}`, () => {
  test.use(use);

  // At state=play: placed, and in the hand.
  for (const [game, at, name, ask, down] of [['one hand', 'others=0&state=play&cards=15', t.reset, t.askReset, 7], ['two hands', 'two=1&state=play&cards=13', t.resetBoth, t.askResetBoth, 10], ['open face', 'others=0&open=3&state=full', en.open.takeBack, en.open.askReset, 1], ['special cards', 'others=0&state=play&cards=15&sleeve=look,sweep', t.reset, t.askReset, 7], ['friends', 'others=3&state=play&cards=13', t.reset, t.askReset, 5]] as const) {
    test(`${game}: a button asks, a yes takes back, and holding the table does nothing`, async ({ page }) => {
      await open(page, at);
      const reset = button(page, name), before = await hand(page).count(), press = (of: Locator) => (touch ? of.tap() : of.click());
      expect(before).toBe(down);
      const cards = await hand(page).evaluateAll((all) => all.map((k) => k.getAttribute('aria-label')));
      for (const where of ['.tb-key[data-id="b0-8"]', '.tb-key[data-id="b0-2"]', '.tb-key[data-id="h0"]']) {
        const b = (await page.locator(where).boundingBox())!;
        await hold(page, b.x + b.width / 2, b.y + b.height / 3, touch);
        await expect(question(page)).toHaveCount(0);
        expect(await hand(page).evaluateAll((all) => all.map((k) => k.getAttribute('aria-label')))).toEqual(cards);
        await expect(page.locator('.tb-key[aria-pressed="true"]')).toHaveCount(0);
      }
      await press(reset);
      await expect(page.getByRole('alertdialog', { name: ask })).toBeVisible();
      await press(button(page, t.keep));
      await expect(question(page)).toHaveCount(0);
      await expect(hand(page)).toHaveCount(before);
      await press(reset);
      await press(page.locator('.tb-ask .tb-yes'));
      expect(await hand(page).count()).toBeGreaterThan(before);
      // Now there is nothing to take back: still there, dark, and it does nothing.
      await expect(reset).toBeDisabled();
      await reset.click({ force: true });
      await expect(question(page)).toHaveCount(0);
    });
  }

  test('by keyboard: from the menu to Reset, the question, and back to the button', async ({ page }) => {
    await open(page, 'others=0&state=play&cards=15');
    if (touch) { await button(page, en.menus.game.menu).focus(); await page.keyboard.press('Tab'); }
    else await button(page, t.reset).focus();
    await expect(button(page, t.reset)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(button(page, t.keep)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(question(page)).toHaveCount(0);
    await expect(button(page, t.reset)).toBeFocused();
  });
});

test('by keyboard the focus stays on the one button, from filling to setting', async ({ page }) => {
  await open(page, 'others=0&state=deal&cards=15');
  await button(page, t.fill).focus();
  await page.keyboard.press('Enter');
  await expect(button(page, t.set)).toBeEnabled();
  await expect(button(page, t.set)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(hand(page)).toHaveCount(0);
});
