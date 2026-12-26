import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { createTestHarness } from 'wrangler';
import { en } from '../web/src/text/en.ts';
import { wire, type Wire } from './wire.ts';

/** One player, two browsers that share nothing but a code, on the built game and the real worker. */
const t = en.sync, alone = en.menus.alone;
/** No record yet: a dash for the eye, words for a screen reader. */
const none = `–${alone.none}`;
const server = createTestHarness({ workers: [{ configPath: fileURLToPath(new URL('../server/wrangler.jsonc', import.meta.url)), vars: { ALLOWED_ORIGINS: '*' } }] });
const wires: Wire[] = [], asked: string[] = [], problems: string[] = [];
let port = 0;
test.beforeAll(async () => { port = Number((await server.listen()).url.port); });
test.afterAll(async () => { for (const w of wires) w.close(); await server.close(); });

class Device {
  readonly page: Page;
  readonly wire: Wire;
  /** Requests about the player so far. */
  sent = 0;
  constructor(page: Page, wire: Wire) {
    this.page = page;
    this.wire = wire;
    page.on('request', (r) => { asked.push(r.url()); if (r.url().includes('/api/players')) this.sent++; });
    page.on('pageerror', (e) => problems.push(String(e.stack)));
  }
  /** Another tab of the same browser. */
  tab = async () => new Device(await this.page.context().newPage(), this.wire);
  static async open(browser: Browser, width: number, height: number): Promise<Device> {
    const way = await wire(port), page = await (await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })).newPage();
    wires.push(way);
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
    await expect(fill).toBeEnabled();
    await fill.press('Enter');
    await this.button(en.arrange.set).click();
    await expect(this.page.locator('.result.done')).toBeVisible();
  }
  next = () => this.page.locator('.btn.next').click();
  level = () => this.page.locator('.xp-level p').first().innerText();
  /** What One hand with 15 cards asks, from "Play alone". */
  async asks(): Promise<void> {
    await this.page.locator('.game[data-game=one]').click();
    await this.page.getByRole('radio', { name: '15' }).check();
  }
  records = async () => {
    await this.asks();
    const all = await this.page.locator('dialog dd').allTextContents();
    await this.page.keyboard.press('Escape');
    await expect(this.page.locator('dialog')).toHaveCount(0);
    return all;
  };
}

test('one player on a computer and a phone', async ({ browser }) => {
  const desk = await Device.open(browser, 1280, 800), phone = await Device.open(browser, 1000, 700);
  let code = '';

  await test.step('a name and a hand on the computer, then a code', async () => {
    await desk.to('#/settings/you');
    await desk.button(en.menus.settings.change).click();
    await desk.page.getByLabel(en.menus.who.name).fill('Igor');
    await desk.button(en.menus.who.save).click();
    await desk.to('#/alone/one/15');
    await desk.playHand(1);
    await desk.next();
    await desk.to('#/settings/you');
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
    await phone.to('#/settings/you');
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
    await desk.again('#/settings/you');
    await expect.poll(desk.level).toBe(await phone.level());
    const xp = Number(/(\d+) /.exec((await phone.page.locator('.xp-level p .quiet').first().innerText()))![1]);
    expect(xp).toBeGreaterThanOrEqual(20);
  });

  await test.step('a run started on the computer goes on on the phone, and the computer moves nothing by itself', async () => {
    await desk.to('#/alone/one/15');
    await expect(desk.page.getByRole('heading', { name: en.solo.heading.one(2, 10) })).toBeAttached();
    await phone.to('#/alone');
    // It has a run of its own, with 13.
    await expect(phone.page.locator('.game[data-game=one]')).toContainText(alone.openMany(2));
    await phone.asks();
    await phone.page.getByRole('link', { name: alone.carryOnAt('hand 2/10') }).click();
    await phone.playHand(2);
    await phone.next();
    await phone.to('#/settings/you');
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
    await desk.to('#/settings/you');
    await desk.says(t.line.ok);
    await phone.page.evaluate(() => dispatchEvent(new Event('online')));
    await expect(phone.page.getByText(t.ended)).toBeVisible();
    await phone.page.locator('.overtaken button').click();
    await expect(phone.page.locator('.game[data-game=one]')).toContainText(alone.open(13, false, 'hand 1/10'));
    await desk.to('#/alone');
    expect(await phone.records()).toEqual(await desk.records());
    expect(await phone.records()).not.toContain(none);
  });

  await test.step('a reset on the phone reaches the computer', async () => {
    await phone.button(alone.reset).click();
    await phone.button(alone.resetYes).click();
    await phone.to('#/settings/you');
    await phone.says(t.line.ok);
    await desk.again('#/alone');
    await expect.poll(desk.records).toEqual([none, none]);
  });

  await test.step('without a connection it plays on, and catches up afterwards', async () => {
    await phone.to('#/alone/two/15');
    await phone.wire.cut();
    await phone.to('#/alone/one/15');
    await phone.playHand(1);
    await phone.to('#/settings/you');
    await phone.says(t.line.waiting);
    phone.wire.mend();
    await phone.says(t.line.ok);
    await desk.again('#/settings/you');
    await expect.poll(desk.level).toBe(await phone.level());
    await desk.to('#/alone');
    await expect.poll(async () => (await desk.records())[0]).not.toBe(none);
  });

  await test.step('the link: out of the address at once, and it asks. Then the copy is deleted', async () => {
    const third = await Device.open(browser, 390, 844);
    await third.to(`#/player/${code}`);
    await expect(third.page.getByRole('heading', { name: t.found('Igor') })).toBeVisible();
    expect(third.page.url()).toBe(`${third.wire.url}#/settings/you`);
    await third.button(t.cancel).click();
    await expect(third.page.locator('.settings-me .bigger')).toHaveText(en.menus.settings.noName);
    await third.to(`#/player/${code}`); // the page is open already
    await third.button(t.use).click();
    await expect(third.page.locator('.settings-me .bigger')).toHaveText('Igor');

    await desk.to('#/settings/you');
    await desk.button(t.show).click();
    await desk.button(t.erase).click();
    await desk.button(t.eraseYes).click();
    await expect(desk.button(t.get)).toBeVisible();
    await phone.again('#/settings/you');
    await expect(phone.page.getByText(t.gone)).toBeVisible();
    await expect(phone.page.locator('.settings-me .bigger')).toHaveText('Igor');
  });

  expect(problems).toEqual([]);
  // Never in an address the server sees. The page's own part after the # is not sent, and Playwright shows it as typed.
  const secret = [code, code.replaceAll('-', '')];
  expect(asked.filter((url) => secret.some((s) => url.split('#')[0]!.toUpperCase().includes(s)))).toEqual([]);
});

test('two tabs of one browser, and another device', async ({ browser }) => {
  const left = await Device.open(browser, 1000, 700), right = await left.tab(), phone = await Device.open(browser, 1000, 700), tabs = [left, right];
  const online = (d: Device) => d.page.evaluate(() => dispatchEvent(new Event('online')));
  const xp = async (d: Device) => Number(/^(\d+)/.exec(await d.page.locator('.xp-level p .quiet').first().innerText())![1]);
  const hands = (d: Device) => d.page.evaluate(() => Object.keys((JSON.parse(localStorage.getItem('scoop.xp') ?? '{}') as { hands?: object }).hands ?? {}).length);
  // The clock is the test's own, for the hours further down.
  await left.page.context().clock.install();
  await left.to('#/settings/you');
  await right.to('#/settings/you');
  await left.button(t.get).click();
  await expect(left.page.locator('.sync-code span')).toHaveCount(3);
  const code = (await left.page.locator('.sync-code span').allInnerTexts()).join('-');
  await left.button(t.close).click();
  await right.says(t.line.ok); // it hears of the code by itself
  await phone.to(`#/player/${code}`);
  await phone.button(t.use).click();
  await phone.says(t.line.ok);

  await test.step('both play at once, and no hand is lost', async () => {
    await left.to('#/alone/one/15');
    await right.to('#/alone/one/13');
    for (let n = 1; n <= 3; n++) { await Promise.all(tabs.map((d) => d.playHand(n))); await Promise.all(tabs.map((d) => d.next())); }
    expect(await hands(left)).toBe(6);
    await Promise.all(tabs.map((d) => d.to('#/settings/you')));
    for (const d of tabs) await d.says(t.line.ok);
    await online(phone);
    await expect.poll(() => hands(phone)).toBe(6);
    expect([await xp(right), await xp(phone)]).toEqual([await xp(left), await xp(left)]);
  });

  await test.step('a change on the phone does not touch a game in one tab, though the other tab hears of it', async () => {
    await left.to('#/alone/one/15');
    await expect(left.page.getByRole('heading', { name: en.solo.heading.one(4, 10) })).toBeAttached();
    await expect(left.page.locator('.tb-key[data-id^="h"]').first()).toHaveAttribute('aria-disabled', 'false');
    await phone.to('#/alone/one/15');
    await phone.playHand(4);
    await phone.next();
    await phone.to('#/settings/cards');
    await phone.page.getByRole('radio', { name: en.menus.settings.backs.palm }).check({ force: true });
    await phone.to('#/settings/you');
    await phone.says(t.line.ok);
    const table = () => left.page.evaluate(() => JSON.stringify([localStorage.getItem('scoop.solo.run.one.15'), JSON.parse(localStorage.getItem('scoop.settings') ?? '{}')]));
    const before = await table(), sent = right.sent;
    await online(right);
    await expect.poll(() => right.sent).toBeGreaterThan(sent);
    await right.page.waitForTimeout(1_000);
    expect(await table()).toBe(before);
    await expect(left.page.getByRole('heading', { name: en.solo.heading.one(4, 10) })).toBeAttached();
    // The game leaves the screen, and then it goes in, in both.
    for (const d of tabs) await d.to('#/settings/cards');
    for (const d of tabs) await expect(d.page.getByRole('radio', { name: en.menus.settings.backs.palm })).toBeChecked();
    await left.to('#/alone/one/15');
    await expect(left.page.getByRole('heading', { name: en.solo.heading.one(5, 10) })).toBeAttached();
    await left.to('#/settings/cards');
  });

  await test.step('a change in one tab settles, and then hours go by without a word', async () => {
    await left.page.getByRole('radio', { name: en.menus.settings.backs.moon }).check({ force: true });
    await expect(right.page.getByRole('radio', { name: en.menus.settings.backs.moon })).toBeChecked();
    const total = () => left.sent + right.sent, pass = async (ms: number) => { for (const d of tabs) await d.page.clock.runFor(ms); await left.page.waitForTimeout(150); };
    const start = total();
    for (let i = 0; i < 12; i++) await pass(5_000);
    const sent = total() - start;
    console.log(`one change with two tabs open: ${sent} requests`);
    expect(sent).toBeLessThanOrEqual(4);
    // Whether it is up to date is on another page, and going there may ask once more.
    for (const d of tabs) await d.to('#/settings/you');
    await pass(5_000);
    for (const d of tabs) await d.says(t.line.ok);
    const settled = total();
    for (let i = 0; i < 24; i++) await pass(10 * 60_000);
    expect(total()).toBe(settled);
    await right.to('#/settings/cards');
    await expect(right.page.getByRole('radio', { name: en.menus.settings.backs.moon })).toBeChecked();
  });
  expect(problems).toEqual([]);
});
