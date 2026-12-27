import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { createTestHarness } from 'wrangler';
import { en } from '../web/src/text/en.ts';
import { Player } from './player.ts';
import { wire, type Wire } from './wire.ts';

/** The music on the built game: what reaches the speaker, and how much audio is alive. */
const server = createTestHarness({ workers: [{ configPath: fileURLToPath(new URL('../server/wrangler.jsonc', import.meta.url)), vars: { ALLOWED_ORIGINS: '*' } }] });
const wires: Wire[] = [], broken: string[] = [];
let port = 0;
const way = async () => { const w = await wire(port); wires.push(w); return w; };
test.beforeAll(async () => { port = Number((await server.listen()).url.port); });
test.afterEach(() => { expect(broken.splice(0)).toEqual([]); });
test.afterAll(async () => { for (const w of wires) w.close(); await server.close(); });

type Tune = 'table' | 'lobby';
interface Ears { /** Audio that is open, and ever made. */ open: number; made: number; /** Loops that play, and ever started. */ loops: number; started: number; /** Whose they are. */ tunes: Tune[]; /** Loudest in the last moment, music and sounds. */ level: number }
/** Runs in the page before the game. */
function listen(): void {
  const audios: AudioContext[] = [], meters = new Map<BaseAudioContext, AnalyserNode>(), playing = new Set<AudioScheduledSourceNode>();
  let made = 0, started = 0;
  const Real = AudioContext, { connect } = AudioNode.prototype, { start, stop } = AudioBufferSourceNode.prototype;
  window.AudioContext = class extends Real { constructor() { super(); made++; audios.push(this); } };
  AudioNode.prototype.connect = function (this: AudioNode, to: never, ...rest: never[]) {
    if ((to as unknown) instanceof AudioDestinationNode) {
      let meter = meters.get(this.context);
      if (!meter) meters.set(this.context, meter = Object.assign(this.context.createAnalyser(), { fftSize: 32768 }));
      connect.call(this, meter as never);
    }
    return connect.call(this, to, ...rest);
  } as never;
  AudioBufferSourceNode.prototype.start = function (...args) { if (this.buffer!.duration > 10) { started++; playing.add(this); } start.apply(this, args); };
  AudioBufferSourceNode.prototype.stop = function (...args) { playing.delete(this); stop.apply(this, args); };
  Object.assign(window, { ears: () => {
    const open = audios.filter((a) => a.state !== 'closed');
    let level = 0;
    for (const a of open) if (a.state === 'running') { const m = meters.get(a)!, d = new Float32Array(m.fftSize); m.getFloatTimeDomainData(d); for (const v of d) level = Math.max(level, Math.abs(v)); }
    const loops = [...playing].filter((s) => s.context.state !== 'closed');
    // Only the lobby's is at half rate.
    return { open: open.length, made, loops: loops.length, tunes: loops.map((s) => ((s as AudioBufferSourceNode).buffer!.sampleRate === 24000 ? 'lobby' : 'table')), started, level };
  } });
}
const ears = (page: Page) => page.evaluate(() => (window as never as { ears(): Ears }).ears());
const heard = (page: Page, more: Partial<Ears> = {}) => expect.poll(async () => { const e = await ears(page); return { ...e, level: e.level > 0.02 && e.level < 0.2 }; }, { timeout: 20_000 }).toMatchObject({ open: 1, loops: 1, tunes: ['table'], level: true, ...more });
const lobby = (page: Page, more: Partial<Ears> = {}) => heard(page, { tunes: ['lobby'], ...more });
const silent = (page: Page, more: Partial<Ears> = {}) => expect.poll(async () => ears(page), { timeout: 20_000 }).toMatchObject({ loops: 0, level: 0, ...more });
const see = (page: Page, seen: boolean) => page.evaluate((s) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => !s }); document.dispatchEvent(new Event('visibilitychange')); }, seen);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const flip = (page: Page) => page.getByRole('switch', { name: en.menus.settings.sound[0]! }).click();
const music = (page: Page, to: keyof typeof en.menus.settings.musicLevels) => page.getByRole('radio', { name: en.menus.settings.musicLevels[to], exact: true }).check();
/** Loudest over a few seconds, so whatever beat it is. */
async function loudest(page: Page): Promise<number> {
  await page.waitForTimeout(1000);
  let most = 0;
  for (let i = 0; i < 8; i++) { most = Math.max(most, (await ears(page)).level); await page.waitForTimeout(500); }
  return most;
}

async function browserFor(browser: Browser): Promise<{ context: BrowserContext; page: Page; url: string }> {
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce' }), w = await way();
  await context.addInitScript(listen);
  context.on('weberror', (e) => broken.push(String(e.error().stack)));
  return { context, page: await context.newPage(), url: w.url };
}
/** From the home screen, by hand. */
async function playAlone(page: Page): Promise<void> {
  await page.locator('a[href="#/alone"]').first().click();
  await page.locator('.game[data-game=one]').click();
  await page.locator('dialog a[href^="#/alone/one/"]').click();
  await expect(button(page, en.arrange.fill)).toBeEnabled();
}
async function settingsInGame(page: Page): Promise<void> {
  await button(page, en.menus.game.menu).click();
  await button(page, en.menus.settings.title).click();
  await page.locator('.set-line', { hasText: en.menus.settings.pages.sound }).click();
}
async function goHome(page: Page): Promise<void> {
  await button(page, en.menus.game.menu).click();
  await button(page, en.menus.game.home).click();
}

test('alone: from the deal, over the next hand, with every combination of the switches, and a second game', async ({ browser }) => {
  const { page, url } = await browserFor(browser);
  await page.goto(url);
  await silent(page, { open: 0, made: 0 });
  await page.locator('a[href="#/how"]').first().click();
  await lobby(page, { started: 1 });
  for (const to of ['#/', '#/settings', '#/settings/sound', '#/alone', '#/new', '#/join', '#/points', '#/']) { await page.evaluate((hash) => { location.hash = hash; }, to); await page.waitForTimeout(150); }
  await lobby(page, { made: 1, started: 1 });
  await playAlone(page);
  await heard(page, { made: 1, started: 2 });

  await button(page, en.arrange.fill).press('Enter');
  await button(page, en.arrange.set).click();
  await expect(page.locator('.result.done')).toBeVisible();
  await page.locator('.btn.next').click();
  await expect(button(page, en.arrange.fill)).toBeEnabled();
  await heard(page, { made: 1, started: 2 });

  await settingsInGame(page);
  await music(page, 'off');
  await silent(page, { open: 1 });
  await flip(page);
  await silent(page, { open: 0 });
  await music(page, 'medium');
  await heard(page, { made: 2, started: 3 });
  await flip(page);
  await heard(page, { made: 2, started: 3 });
  const medium = await loudest(page);
  await music(page, 'high');
  expect(await loudest(page)).toBeGreaterThan(medium * 1.3);
  await music(page, 'low');
  expect(await loudest(page)).toBeLessThan(medium * 0.8);
  await music(page, 'medium');
  await heard(page, { made: 2, started: 3 });
  await button(page, en.menus.points.close).click();

  await goHome(page);
  await lobby(page, { made: 2, started: 4 });
  await playAlone(page);
  await heard(page, { made: 2, started: 5 });
  // Faster than it fades.
  await page.evaluate(async () => { for (const to of ['#/', '#/alone/two/13', '#/settings', '#/alone/one/13', '#/', '#/alone/one/15']) { location.hash = to; await new Promise((ok) => setTimeout(ok, 60)); } });
  await page.waitForTimeout(2500);
  await heard(page, { made: 2, started: 6 }); // the lobby's, once
});

test('in the menus: the switch, and a second window', async ({ browser }) => {
  const { context, page, url } = await browserFor(browser);
  await page.goto(`${url}#/settings/sound`);
  await silent(page, { made: 0 });
  await page.keyboard.press('Shift');
  await lobby(page, { started: 1 });
  const medium = await loudest(page);
  await music(page, 'high');
  expect(await loudest(page)).toBeGreaterThan(medium * 1.3);
  await lobby(page, { started: 1 });
  await music(page, 'off');
  await silent(page, { open: 1 });
  await music(page, 'medium');
  await lobby(page, { made: 1, started: 2 });

  const other = await context.newPage();
  await other.goto(url);
  await silent(other, { made: 0 });
  await other.keyboard.press('Shift');
  await lobby(other);
  await silent(page);
  await page.keyboard.press('Shift');
  await lobby(page);
  await silent(other);
});

test('out of sight, a second window, and an hour', async ({ browser }) => {
  const { context, page, url } = await browserFor(browser);
  await page.clock.install();
  await page.goto(url);
  await playAlone(page);
  await heard(page);
  await see(page, false);
  await silent(page);
  await see(page, true);
  await heard(page);
  await page.keyboard.press('Shift'); // the first touch after it makes new audio
  await heard(page, { made: 2 });

  const other = await context.newPage();
  await other.goto(url);
  await playAlone(other);
  await heard(other);
  await silent(page);
  await page.keyboard.press('Shift');
  await heard(page);
  await silent(other);
  await other.close();

  const { started } = await ears(page);
  for (let i = 0; i < 60; i++) await page.clock.fastForward(60_000);
  await heard(page, { made: 2, started });
});

test('an iPhone: the phone’s audio is held for either switch, and not when out of sight', async ({ browser }) => {
  const { context, page, url } = await browserFor(browser);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { get: () => 'iPhone' });
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
    Object.assign(navigator, { audioSession: { type: 'auto' } });
  });
  const session = () => page.evaluate(() => (navigator as never as { audioSession: { type: string } }).audioSession.type);
  await page.goto(url);
  expect(await session()).toBe('auto');
  await page.keyboard.press('Shift');
  await lobby(page);
  expect(await session()).toBe('playback');
  await playAlone(page);
  await heard(page);
  await see(page, false);
  await silent(page);
  expect(await session()).toBe('auto');
  await see(page, true);
  await silent(page);
  await settingsInGame(page);
  await heard(page);
  await expect(page.getByText(en.menus.settings.soundOnPhone)).toHaveCount(1);
  await flip(page);
  await heard(page);
  expect(await session()).toBe('playback');
  await music(page, 'off');
  await silent(page, { open: 0 });
  expect(await session()).toBe('auto');
  await button(page, en.menus.points.close).click();
  await goHome(page);
  await page.locator('a[href="#/how"]').first().click();
  await silent(page, { open: 0 });
  expect(await session()).toBe('auto');
});

test('with no network at all', async ({ browser }) => {
  const { context, page, url } = await browserFor(browser);
  await page.goto(url);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  wires.at(-1)!.cut();
  await context.setOffline(true);
  await page.reload();
  await page.keyboard.press('Shift');
  await lobby(page);
  await playAlone(page);
  await heard(page);
});

test('online: the lobby’s tune in the waiting room, then the table’s without a break from the deal into the next round', async ({ browser }) => {
  const players = await Promise.all(['Igor', 'Marina'].map(async (name) => Player.open(browser, name, await way(), { viewport: { width: 1000, height: 700 } })));
  const [igor, marina] = players as [Player, Player], both = <T,>(what: (p: Player) => Promise<T>) => Promise.all(players.map(what));
  await both((p) => p.page.addInitScript(listen));
  await igor.page.goto(`${igor.wire.url}#/new`);
  await igor.nameYourself();
  await igor.button(en.menus.who.next).click();
  await igor.button(en.menus.table.create).click();
  const code = await igor.page.locator('.code-big').innerText();
  await marina.page.goto(`${marina.wire.url}#/t/${code}`);
  await marina.nameYourself();
  await marina.button(en.menus.join.sit).click();
  await marina.button(en.menus.lobby.imReady).click();
  await both((p) => lobby(p.page, { made: 1, started: 1 }));
  await igor.button(en.menus.lobby.start).click();
  await both((p) => p.canArrange(1));
  await both((p) => heard(p.page, { made: 1, started: 2 }));
  await both(async (p) => { await p.place(13); await p.setHand(); });
  await both((p) => p.next(1));
  await both((p) => p.canArrange(2));
  await both((p) => heard(p.page, { made: 1, started: 2 }));
  await marina.leave();
  await lobby(marina.page);
  await lobby(igor.page); // the match stops and asks
  await both(async (p) => expect(p.problems, p.name).toEqual([]));
});
