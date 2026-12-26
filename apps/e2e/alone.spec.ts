import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Page } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';
import { en } from '../web/src/text/en.ts';

/** Choosing a game to play alone, in the built game: which game, then what it asks, and back again. */
let site: PreviewServer, url = '';
test.beforeAll(async () => {
  site = await preview({ root: fileURLToPath(new URL('../web', import.meta.url)), preview: { port: 0 }, logLevel: 'error' });
  url = site.resolvedUrls!.local[0]!;
});
test.afterAll(() => site?.close());

const t = en.menus.alone;
const game = (page: Page, kind: string) => page.locator(`.game[data-game=${kind}]`), asks = (page: Page, name: string) => page.getByRole('dialog', { name });
const again = (page: Page) => page.locator('.again .key'), choice = (page: Page, name: string) => page.getByRole('radio', { name });
const dealt = (page: Page) => expect(page.locator('.tb-key[data-id="h0"]')).toBeAttached();
async function leave(page: Page): Promise<void> {
  await page.getByRole('button', { name: en.menus.game.menu, exact: true }).click();
  await page.getByRole('button', { name: en.menus.game.home, exact: true }).click();
  await expect(page).toHaveURL(/#\/$/);
}

const { defaultBrowserType: _, ...iphone } = devices['iPhone 13'];
for (const [name, use] of [['a phone', iphone], ['a computer', { viewport: { width: 1280, height: 800 } }], ['less motion', { ...iphone, reducedMotion: 'reduce' as const }]] as const) {
  test.describe(name, () => {
    test.use(use);

    test('pick, change, start, leave, and carry on in one tap', async ({ page }) => {
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(String(e)));
      await page.goto(url);
      await page.locator('a[href="#/alone"]').click();
      await expect(game(page, 'one')).toBeVisible();
      await expect(again(page)).toHaveCount(0);

      // Only what each asks.
      await game(page, 'two').click();
      await expect(asks(page, t.two).getByRole('radio')).toHaveCount(3);
      await page.getByRole('button', { name: t.close }).click();
      await expect(page.locator('dialog')).toHaveCount(0);
      await expect(game(page, 'two')).toBeFocused();
      await game(page, 'open').click();
      await expect(asks(page, t.openFace).getByRole('radio')).toHaveCount(2);
      await page.keyboard.press('Escape');
      await expect(game(page, 'open')).toBeFocused();

      await game(page, 'one').click();
      await choice(page, '17').check();
      await choice(page, t.special).check();
      await page.getByRole('link', { name: t.start }).click();
      await expect(page).toHaveURL(/#\/alone\/sleeve\/17$/);
      await dealt(page);
      await leave(page);

      await page.locator('a[href="#/alone"]').click();
      await expect(game(page, 'one')).toContainText(t.open(17, true, 'hand 1/10'));
      await expect(again(page)).toContainText(t.carryOn);
      await expect(again(page)).toContainText(t.whatAt(t.what(t.one, 17, true), 'hand 1/10'));

      // The button is about exactly what is lit, and the way to the open run is marked.
      await game(page, 'one').click();
      const go = asks(page, t.one).locator('.key'), number = choice(page, `17, ${t.openRun}`);
      await expect(number).toBeChecked();
      await expect(go).toHaveText(t.carryOnAt('hand 1/10'));
      await choice(page, '15').check();
      await expect(go).toHaveText(t.start);
      await expect(page.locator('dialog .mark')).toHaveCount(1);
      await number.check();
      await choice(page, t.plain).check();
      await expect(go).toHaveText(t.start);
      await choice(page, `${t.special}, ${t.openRun}`).check();
      await expect(go).toHaveText(t.carryOnAt('hand 1/10'));
      // Beside it.
      await page.mouse.click(5, 5);
      await expect(page.locator('dialog')).toHaveCount(0);

      await again(page).click();
      await expect(page).toHaveURL(/#\/alone\/sleeve\/17$/);
      await dealt(page);
      expect(problems).toEqual([]);
    });

    test('Back: out of what it asks, out of the game, and from How it works', async ({ page }) => {
      await page.goto(url);
      await page.locator('a[href="#/alone"]').click();
      await game(page, 'open').click();
      await expect(asks(page, t.openFace)).toBeVisible();
      await page.goBack();
      await expect(page.locator('dialog')).toHaveCount(0);
      await expect(game(page, 'open')).toBeFocused();
      await expect(page).toHaveURL(/#\/alone$/);
      await page.goForward();
      await expect(asks(page, t.openFace)).toBeVisible();

      // How it works, and back to the same, with what was picked.
      await choice(page, t.special).check();
      await page.getByRole('link', { name: t.openHow }).click();
      await expect(page).toHaveURL(/#\/how\/open$/);
      await page.locator('.back').click();
      await expect(asks(page, t.openFace)).toBeVisible();
      await expect(choice(page, t.special)).toBeChecked();
      // A reload finds it as it was, and one Back still closes it.
      await page.reload();
      await expect(asks(page, t.openFace)).toBeVisible();
      await page.getByRole('link', { name: t.start }).click();
      await dealt(page);
      // From the game to the page under it, and from there home.
      await page.goBack();
      await expect(game(page, 'open')).toContainText(t.open(null, true, 'hand 1/10'));
      await expect(page.locator('dialog')).toHaveCount(0);
      await page.goBack();
      await expect(page).toHaveURL(/#?\/?$/);
      await expect(page.locator('.front')).toBeVisible();
    });
  });
}

test('the keyboard stays inside, and the arrows change what is picked', async ({ page }) => {
  await page.goto(`${url}#/alone`);
  await game(page, 'one').press('Enter');
  await expect(asks(page, t.one).getByRole('heading')).toBeFocused();
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    seen.add(await page.evaluate(() => { const e = document.activeElement!; return e === document.body ? 'browser' : e.closest('dialog') ? 'inside' : 'outside'; }));
  }
  expect(seen).not.toContain('outside');
  await choice(page, '15').focus();
  await page.keyboard.press('ArrowRight');
  await expect(choice(page, '17')).toBeChecked();
});

test('the old addresses still go to their game', async ({ page }) => {
  for (const [at, last] of [['one/15', 'h14'], ['sleeve/15', 'h14'], ['two', 'h0'], ['open', 'h4'], ['opensleeve', 'h4']] as const) {
    await page.goto(`${url}#/alone/${at}`);
    await expect(page.locator(`.tb-key[data-id="${last}"]`)).toBeAttached();
  }
});

test('whoever played before this was kept finds everything, and a reset still asks', async ({ page }) => {
  await page.goto(url);
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('scoop.solo.cards', '13'); localStorage.setItem('scoop.solo.records', JSON.stringify({ one: { bestHand: 40, bestRun: 160 }, two: { bestRound: 77, lastRun: 210 } })); });
  await page.goto(`${url}#/alone`);
  await page.reload();
  await expect(again(page)).toContainText(t.again);
  await expect(again(page)).toContainText(t.what(t.one, 13, false));
  await game(page, 'one').click();
  await expect(page.locator('dialog dd')).toHaveText(['40', '160']);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: t.reset }).click();
  await page.getByRole('button', { name: t.resetYes, exact: true }).click();
  await expect(page.getByRole('button', { name: t.reset })).toHaveCount(0);
  await game(page, 'one').click();
  await expect(page.locator('dialog dd')).toHaveText([`–${t.none}`, `–${t.none}`]);
});
