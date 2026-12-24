import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { createTestHarness } from 'wrangler';
import { en } from '../web/src/text/en.ts';
import { wire, type Wire } from './wire.ts';

/** One player, two browsers that share nothing but a code, on the built game and the real worker. */
const t = en.sync, alone = en.menus.alone;
const server = createTestHarness({ workers: [{ configPath: fileURLToPath(new URL('../server/wrangler.jsonc', import.meta.url)), vars: { ALLOWED_ORIGINS: '*' } }] });
const wires: Wire[] = [], asked: string[] = [], problems: string[] = [];
let port = 0;
test.beforeAll(async () => { port = Number((await server.listen()).url.port); });
test.afterAll(async () => { for (const w of wires) w.close(); await server.close(); });

class Device {
  readonly page: Page;
  readonly wire: Wire;
  constructor(page: Page, wire: Wire) { this.page = page; this.wire = wire; }
  static async open(browser: Browser, width: number, height: number): Promise<Device> {
    const way = await wire(port), page = await (await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })).newPage();
    wires.push(way);
    page.on('request', (r) => asked.push(r.url()));
    page.on('pageerror', (e) => problems.push(String(e.stack)));
    return new Device(page, way);
  }
  to = async (path: string) => { await this.page.goto(this.wire.url + path); };
  /** As on opening the game again. */
  again = async (path: string) => { await this.to(path); await this.page.reload(); };
  button = (name: string) => this.page.getByRole('button', { name, exact: true });
  async says(line: string): Promise<void> { await expect(this.page.locator('.sync-row [role=status]')).toHaveText(line, { timeout: 30_000 }); }
  /** One hand of a run that is open on screen: the cards wherever they fit. */
  async playHand(n: number): Promise<void> {
    await expect(this.page.getByRole('heading', { name: en.solo.heading.one(n, 10) })).toBeAttached();
    const fill = this.button(en.arrange.fill);
    await expect(fill).toHaveAttribute('aria-disabled', 'false');
    await fill.press('Enter');
    await this.button(en.arrange.set).click();
    await expect(this.page.locator('.result.done')).toBeVisible();
  }
  next = () => this.page.locator('.btn.next').click();
  level = () => this.page.locator('.xp-level p').first().innerText();
  records = () => this.page.locator('.mode').first().locator('dd').allInnerTexts();
}

test('one player on a computer and a phone', async ({ browser }) => {
  const desk = await Device.open(browser, 1280, 800), phone = await Device.open(browser, 1000, 700);
  let code = '';

  await test.step('a name and a hand on the computer, then a code', async () => {
    await desk.to('#/settings');
    await desk.button(en.menus.settings.change).click();
    await desk.page.getByLabel(en.menus.who.name).fill('Igor');
    await desk.button(en.menus.who.save).click();
    await desk.to('#/alone/one/15');
    await desk.playHand(1);
    await desk.next();
    await desk.to('#/settings');
    await desk.button(t.get).click();
    await expect(desk.page.locator('.sync-code span')).toHaveCount(3);
    code = (await desk.page.locator('.sync-code span').allInnerTexts()).join('-');
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){2}$/);
    await desk.button(t.close).click();
    await desk.says(t.line.ok);
  });

  await test.step('a wrong code says so, the right one asks first', async () => {
    await phone.to('#/alone/one/13');
    await phone.playHand(1);
    await phone.to('#/settings');
    await phone.button(t.type).click();
    const field = phone.page.getByLabel(t.label, { exact: true });
    await field.fill('AAAA-AAAA-AAAA');
    await phone.button(t.find).click();
    await expect(phone.page.getByText(t.errors['no-player'])).toBeVisible();
    await field.fill(code.toLowerCase().replaceAll('-', ' '));
    await phone.button(t.find).click();
    await expect(phone.page.getByRole('heading', { name: t.found('Igor') })).toBeVisible();
    await expect(phone.page.locator('.settings-me .bigger')).toHaveText(en.menus.settings.noName);
    await phone.button(t.use).click();
    await expect(phone.page.locator('.settings-me .bigger')).toHaveText('Igor');
    await phone.says(t.line.ok);
  });

  await test.step('experience from both, on both', async () => {
    await desk.again('#/settings');
    await expect.poll(desk.level).toBe(await phone.level());
    const xp = Number(/(\d+) /.exec((await phone.page.locator('.xp-level p .quiet').first().innerText()))![1]);
    expect(xp).toBeGreaterThanOrEqual(20);
  });

  await test.step('a run started on the computer goes on on the phone, and the computer moves nothing by itself', async () => {
    await desk.to('#/alone/one/15');
    await expect(desk.page.getByRole('heading', { name: en.solo.heading.one(2, 10) })).toBeAttached();
    await phone.to('#/alone');
    await phone.page.getByRole('link', { name: alone.carryOn }).first().click();
    await phone.playHand(2);
    await phone.next();
    await phone.to('#/settings');
    await phone.says(t.line.ok);
    const cards = () => desk.page.locator('.tb-key[data-id^="h"]').evaluateAll((all) => all.map((k) => k.getAttribute('aria-label')));
    const before = await cards();
    await desk.page.evaluate(() => dispatchEvent(new Event('online')));
    await expect(desk.page.getByText(t.further)).toBeVisible();
    expect(await cards()).toEqual(before);
    await desk.page.locator('.overtaken button').click();
    await expect(desk.page.getByRole('heading', { name: en.solo.heading.one(3, 10) })).toBeAttached();
    await expect(desk.page.getByText(t.further)).toHaveCount(0);
  });

  await test.step('and is finished there. The phone hears of it, and of the records', async () => {
    await phone.to('#/alone/one/15');
    for (let n = 3; n <= 10; n++) { await desk.playHand(n); await desk.next(); }
    await expect(desk.page.locator('.run-end.done')).toBeVisible();
    await desk.page.locator('.btn.home').click();
    await desk.to('#/settings');
    await desk.says(t.line.ok);
    await phone.page.evaluate(() => dispatchEvent(new Event('online')));
    await expect(phone.page.getByText(t.ended)).toBeVisible();
    await phone.page.locator('.overtaken button').click();
    await expect(phone.page.getByRole('link', { name: alone.start }).first()).toBeVisible();
    await desk.to('#/alone');
    expect(await phone.records()).toEqual(await desk.records());
    expect(await phone.records()).not.toContain(alone.none);
  });

  await test.step('a reset on the phone reaches the computer', async () => {
    await phone.button(alone.reset).click();
    await phone.button(alone.resetYes).click();
    await phone.to('#/settings');
    await phone.says(t.line.ok);
    await desk.again('#/alone');
    await expect.poll(desk.records).toEqual([alone.none, alone.none]);
  });

  await test.step('without a connection it plays on, and catches up afterwards', async () => {
    await phone.to('#/alone/two/15');
    await phone.wire.cut();
    await phone.to('#/alone/one/15');
    await phone.playHand(1);
    await phone.to('#/settings');
    await phone.says(t.line.waiting);
    phone.wire.mend();
    await phone.says(t.line.ok);
    await desk.again('#/settings');
    await expect.poll(desk.level).toBe(await phone.level());
    await desk.to('#/alone');
    await expect.poll(async () => (await desk.records())[0]).not.toBe(alone.none);
  });

  await test.step('the link: out of the address at once, and it asks. Then the copy is deleted', async () => {
    const third = await Device.open(browser, 390, 844);
    await third.to(`#/player/${code}`);
    await expect(third.page.getByRole('heading', { name: t.found('Igor') })).toBeVisible();
    expect(third.page.url()).toBe(`${third.wire.url}#/settings`);
    await third.button(t.cancel).click();
    await expect(third.page.locator('.settings-me .bigger')).toHaveText(en.menus.settings.noName);
    await third.to(`#/player/${code}`); // the page is open already
    await third.button(t.use).click();
    await expect(third.page.locator('.settings-me .bigger')).toHaveText('Igor');

    await desk.to('#/settings');
    await desk.button(t.show).click();
    await desk.button(t.erase).click();
    await desk.button(t.eraseYes).click();
    await expect(desk.button(t.get)).toBeVisible();
    await phone.again('#/settings');
    await expect(phone.page.getByText(t.gone)).toBeVisible();
    await expect(phone.page.locator('.settings-me .bigger')).toHaveText('Igor');
  });

  expect(problems).toEqual([]);
  // Never in an address the server sees. The page's own part after the # is not sent, and Playwright shows it as typed.
  const secret = [code, code.replaceAll('-', '')];
  expect(asked.filter((url) => secret.some((s) => url.split('#')[0]!.toUpperCase().includes(s)))).toEqual([]);
});
