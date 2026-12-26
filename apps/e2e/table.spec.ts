import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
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

test('by keyboard the focus stays on the one button, from filling to setting', async ({ page }) => {
  await open(page, 'others=0&state=deal&cards=15');
  await button(page, t.fill).focus();
  await page.keyboard.press('Enter');
  await expect(button(page, t.set)).toBeEnabled();
  await expect(button(page, t.set)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(hand(page)).toHaveCount(0);
});
