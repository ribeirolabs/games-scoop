import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { en } from '../web/src/text/en.ts';

/** Settings is a list with a page for each line. Back, on the screen or the browser's own, always goes one step up. */
const t = en.menus.settings, menu = en.menus.game;
let vite: ViteDevServer, url = '';
test.beforeAll(async () => {
  vite = await createServer({ root: fileURLToPath(new URL('../web', import.meta.url)), server: { port: 0, hmr: false }, logLevel: 'error' });
  await vite.listen();
  url = vite.resolvedUrls!.local[0]!;
});
test.afterAll(() => vite?.close());

const problems: string[] = [];
async function open(browser: Browser, path: string, { width = 393, height = 793, xp = 5000 } = {}): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  page.on('pageerror', (e) => problems.push(String(e.stack)));
  await page.addInitScript((xp) => { localStorage.setItem('scoop.xp', JSON.stringify({ version: 1, hands: { aaaaaaaa: xp }, told: 16, toldRooms: 16 })); }, xp);
  await page.goto(url + path);
  return page;
}
const line = (page: Page, name: string) => page.locator('.set-line', { hasText: name });
const at = (page: Page, path: string) => expect.poll(() => new URL(page.url()).hash).toBe(path);
const title = (page: Page) => page.locator('h1');
test.afterEach(() => expect(problems).toEqual([]));

for (const [how, back] of [
  ['the Back on the screen', (page: Page) => page.locator('.back').click()],
  ['the browser’s Back', (page: Page) => page.goBack()],
] as const) {
  test(`one step up with ${how}, and the keyboard comes along`, async ({ browser }) => {
    const page = await open(browser, '#/');
    await page.getByRole('link', { name: en.menus.home.settings, exact: true }).click();
    await line(page, t.pages.cards).click();
    await expect(title(page)).toBeFocused();
    await expect(title(page)).toHaveText(t.pages.cards);
    await page.getByRole('radio', { name: t.backs.koi }).check({ force: true });
    await back(page);
    await at(page, '#/settings');
    await expect(line(page, t.pages.cards)).toBeFocused();
    await expect(line(page, t.pages.cards)).toContainText(t.cardsSay(t.backs.koi, true));
    await back(page);
    await at(page, '#/');

    // The portrait goes straight to its page, and back from there passes the list.
    await page.locator('.home-me').click();
    await expect(title(page)).toHaveText(t.pages.you);
    await back(page);
    await at(page, '#/settings');
    await expect(title(page)).toHaveText(t.title);
    await back(page);
    await at(page, '#/');
    await page.goForward();
    await at(page, '#/settings');
    await page.goForward();
    await at(page, '#/settings/you');
  });
}

test('a page opened from outside goes to the list, then Home', async ({ browser }) => {
  const page = await open(browser, '#/settings/place');
  await expect(title(page)).toHaveText(t.pages.place);
  await page.reload();
  await page.locator('.back').click();
  await at(page, '#/settings');
  await page.reload();
  await page.locator('.back').click();
  await at(page, '#/');
});

test('on a computer the list stays, and Back leaves', async ({ browser }) => {
  const page = await open(browser, '#/', { width: 1280, height: 800 });
  await page.getByRole('link', { name: en.menus.home.settings, exact: true }).click();
  await expect(line(page, t.pages.cards)).toHaveAttribute('aria-current', 'page');
  await line(page, t.pages.place).press('Enter');
  await at(page, '#/settings/place');
  await expect(line(page, t.pages.place)).toBeFocused();
  await page.getByRole('radio', { name: t.rooms.aquarium }).check({ force: true });
  await expect(line(page, t.pages.place)).toContainText(t.rooms.aquarium);
  await line(page, t.pages.sound).click();
  await page.goBack();
  await at(page, '#/');
});

test('over a game it closes one step at a time, and the game is as it was', async ({ browser }) => {
  const page = await open(browser, '#/alone/one/15'), dialog = page.locator('dialog[open]');
  const cards = () => page.locator('.tb-key[data-id^="h"]').evaluateAll((all) => all.map((k) => k.getAttribute('aria-label')));
  const key = page.getByRole('button', { name: menu.menu, exact: true });
  await expect(page.locator('.tb-key[data-id^="h"]').first()).toHaveAttribute('aria-disabled', 'false');
  const before = await cards(), address = page.url();
  const settings = async () => { await key.click(); await dialog.getByRole('button', { name: t.title }).click(); };
  const closed = async () => {
    await expect(dialog).toHaveCount(0);
    await expect(key).toBeFocused();
    expect(page.url()).toBe(address);
    expect(await cards()).toEqual(before);
  };
  await settings();
  await expect(line(page, en.menus.settings.youSay)).toHaveCount(0);
  await line(page, t.pages.sound).click();
  await expect(dialog.locator('h2')).toBeFocused();
  await dialog.getByRole('radio', { name: t.musicLevels.off, exact: true }).check();
  await page.goBack();
  await expect(line(page, t.pages.sound)).toBeFocused();
  await expect(line(page, t.pages.sound)).toContainText(t.soundSay(false, true, false));
  await page.goBack();
  await closed();

  // Escape is one step too. Then the buttons, and the Close that skips the list.
  await settings();
  await line(page, t.pages.cards).click();
  await expect(dialog).not.toContainText(/level|xp/i);
  await page.keyboard.press('Escape');
  await line(page, t.pages.place).click();
  await dialog.locator('.back').click();
  await line(page, t.pages.place).click();
  await dialog.getByRole('button', { name: en.menus.points.close }).click();
  await closed();

  // Nothing is left behind: the next step back leaves the game.
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (history.state as { step?: number }).step ?? 0)).toBe(0);
});

test('over a game there is no Place with only the back room', async ({ browser }) => {
  const page = await open(browser, '#/dev/menus/menu-over-game', { xp: 10 });
  await page.getByRole('button', { name: t.title }).click();
  await expect(page.locator('.set-line')).toHaveCount(2);
});

/** Only a build has a version, so here the page gets one by hand, and the site answers with another. */
test('says which version it is, and brings the newer one', async ({ browser }) => {
  const page = await open(browser, '#/'), v = en.version, old = '0ld0000 2026-12-01T10:00:00+00:00', fresh = 'f4e5400 2026-12-02T10:00:00+00:00';
  let opens = old, site = old;
  await page.route(url, async (route) => {
    const response = await route.fetch(), version = route.request().isNavigationRequest() ? opens : site;
    await route.fulfill({ response, body: (await response.text()).replace('<head>', `<head><meta name="version" content="${version}">`) });
  });
  const shows = page.locator('.version'), update = page.getByRole('button', { name: v.update });
  await page.goto(`${url}#/settings`);
  await page.reload();
  await expect(shows).toContainText('0ld0000');
  await expect(shows).toContainText(v.newest.yes);
  await expect(update).toHaveCount(0);

  site = fresh;
  await page.reload();
  await expect(shows).toContainText(v.newest.no);
  opens = fresh;
  await update.click();
  await expect(shows).toContainText('f4e5400');
  await expect(shows).toContainText(v.newest.yes);
  await at(page, '#/settings');

  await page.route(url, (route) => (route.request().isNavigationRequest() ? route.fallback() : route.abort()));
  await page.reload();
  await expect(shows).toContainText(v.newest.unknown);
});

/** Installed, it stays open for days and has no reload button. */
test('Home says so when a newer version comes while the game is open', async ({ browser }) => {
  const page = await open(browser, '#/'), old = '0ld0000 2026-12-01T10:00:00+00:00', fresh = 'f4e5400 2026-12-02T10:00:00+00:00';
  let opens = old, site = old;
  await page.route(url, async (route) => {
    const response = await route.fetch(), version = route.request().isNavigationRequest() ? opens : site;
    await route.fulfill({ response, body: (await response.text()).replace('<head>', `<head><meta name="version" content="${version}">`) });
  });
  const update = page.getByRole('button', { name: en.version.news }), back = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const menu = () => page.locator('.front nav a, .home-me').evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }));
  for (const size of [{ width: 393, height: 793 }, { width: 375, height: 553 }, { width: 360, height: 640 }, { width: 852, height: 393 }, { width: 667, height: 331 }, { width: 820, height: 1180 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(size);
    opens = site = old;
    const asked = page.waitForResponse((r) => r.url() === url && !r.request().isNavigationRequest());
    await page.reload();
    await asked;
    await expect(page.locator('.front nav')).toBeVisible();
    await expect(update).toHaveCount(0);
    const before = await menu();
    site = fresh;
    await back();
    await expect(update).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`home-${size.width}.png`) });
    expect(await menu()).toEqual(before);
    const it = (await update.boundingBox())!;
    expect(it.y + it.height).toBeLessThanOrEqual(size.height);
    for (const [x, y, w, h] of before) expect(it.x + it.width <= x! || it.x >= x! + w! || it.y + it.height <= y! || it.y >= y! + h!, `${size.width}: over ${[x, y, w, h]}`).toBe(true);
  }
  opens = fresh;
  await update.click();
  await expect(page.locator('.front nav')).toBeVisible();
  await expect.poll(() => page.locator('meta[name=version]').getAttribute('content')).toBe(fresh);
  await expect(update).toHaveCount(0);
});
