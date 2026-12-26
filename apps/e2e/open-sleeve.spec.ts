import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Page } from '@playwright/test';
import { parseCards, type Card } from 'poker-hands';
import { preview, type PreviewServer } from 'vite';
import { en } from '../web/src/text/en.ts';

/** The four special cards of open face, in the built game and without a network. */
let site: PreviewServer, url = '';
test.beforeAll(async () => {
  site = await preview({ root: fileURLToPath(new URL('../web', import.meta.url)), preview: { port: 0 }, logLevel: 'error' });
  url = site.resolvedUrls!.local[0]!;
});
test.afterAll(() => site?.close());

const KEY = 'scoop.solo.run.opensleeve.17', t = en.sleeve;
/** Five, then three at a time. The third of each turn is left out: Kc, 2h, 3s. */
const DEALT = parseCards('5c Qs Qd As Jh 6d 6h Kc 9d 8h 2h 9c 5d 4s Ts Td 3s');
type Spots = (Card | null)[];
interface Kept { deal: { dealt: Card[]; boards: [Spots]; turn: number; out?: Card[]; moves?: unknown[] }; sleeve: { held: string[]; step: number } }
const kept = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY) as Promise<Kept>;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const special = (page: Page, card: string) => page.locator(`.held [data-card="${card}"]`), key = (page: Page, id: string) => page.locator(`.tb-key[data-id="${id}"]`);
const name = (card: Card) => { const rank = ({ T: '10', J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' } as Record<string, string>)[card[0]!] ?? card[0]!; return new RegExp(rank, 'i'); };

/** Opens a run in its third turn, with these held. Seven cards lie on the board, from the bottom row's left. */
async function open(page: Page, held: string[], turn = 2): Promise<string[]> {
  const problems: string[] = [], board: Spots = Array(13).fill(null), set = turn ? [0, 1, 2, 3, 4, ...(turn > 1 ? [5, 6] : [])] : [];
  page.on('pageerror', (e) => problems.push(String(e)));
  [8, 3, 4, 9, 10, 0, 11].forEach((spot, i) => { if (i in set) board[spot] = DEALT[set[i]!]!; });
  const run = { version: 1, id: 'test', mode: 'opensleeve', cards: 17, done: [], deal: { id: 'test-now', dealt: DEALT, boards: [board], turn }, bestRunBefore: null, over: false, sleeve: { step: 5, held, passed: 1, more: false, win: null } };
  await page.addInitScript(([key, run]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, run); }, [KEY, JSON.stringify(run)] as const);
  await page.goto(`${url}#/alone/opensleeve`);
  await ready(page);
  return problems;
}
const ready = (page: Page, last = 'h2') => expect(page.locator(`.tb-key[data-id="${last}"][aria-disabled="false"]`)).toBeAttached();
/** A real touch, on the canvas under the unseen button. */
const touch = async (page: Page, id: string) => { const b = (await key(page, id).boundingBox())!; await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
const hand = (page: Page) => page.locator('.tb-key[data-id^="h"]').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')!));

const { defaultBrowserType: _, ...iphone } = devices['iPhone 13'];
test.describe('on a phone', () => {
  test.use(iphone);

  test('Slip: a card that was set goes to a free spot, and only there', async ({ page }) => {
    const problems = await open(page, ['slip', 'rewind']);
    await special(page, 'slip').tap();
    await expect(page.locator('.tb-status')).toHaveText(t.line.slip(t.cards.slip.name));
    await expect(button(page, t.move)).toBeDisabled();
    await touch(page, 'b0-1'); // a spot before a card means nothing
    await touch(page, 'h0'); // and so does a card of this turn
    await expect(page.locator('.tb-key[aria-pressed="true"]')).toHaveCount(0);
    await touch(page, 'b0-8');
    await touch(page, 'b0-3'); // changed their mind: another card
    await touch(page, 'b0-4'); // on another card is no spot, but that one is taken instead
    await expect(key(page, 'b0-4')).toHaveAttribute('aria-pressed', 'true');
    await touch(page, 'b0-12');
    await touch(page, 'b0-1');
    await expect(page.locator('.tb-key[aria-pressed="true"]')).toHaveCount(2);
    await button(page, t.move).tap();
    const { deal, sleeve } = await kept(page);
    expect([deal.boards[0][4], deal.boards[0][1], deal.turn, deal.dealt, sleeve.held]).toEqual([null, 'Qd', 2, DEALT, ['rewind']]);
    await expect(key(page, 'b0-1')).toHaveAttribute('aria-label', /Queen/i);
    expect(await hand(page)).toHaveLength(3);
    // The turn goes on, also after closing.
    await page.reload();
    await ready(page);
    await touch(page, 'h0');
    await touch(page, 'b0-12');
    await touch(page, 'h0');
    await touch(page, 'b0-7');
    await button(page, en.open.set(2)).tap();
    await expect.poll(async () => (await kept(page)).deal.turn).toBe(3);
    expect(problems).toEqual([]);
  });

  test('Lost and found: one of those left out joins the hand, and two still go down', async ({ page }) => {
    const problems = await open(page, ['found']);
    await special(page, 'found').tap();
    await expect(page.locator('[data-id^="o"]')).toHaveCount(1);
    await expect(button(page, t.takeBack)).toBeDisabled();
    await touch(page, 'o0');
    await button(page, t.takeBack).tap();
    const { deal, sleeve } = await kept(page);
    expect([deal.moves, sleeve.held]).toEqual([[{ card: 'Kc', from: 1, to: 2 }], []]);
    await ready(page, 'h3');
    await expect(page.locator('[data-id^="o"]')).toHaveCount(0);
    expect((await hand(page)).at(-1)).toMatch(name('Kc'));
    await expect(page.locator('.tb-status')).toContainText(en.open.asks(2, 2, 4));
    await page.reload();
    await ready(page, 'h3');
    await touch(page, 'h3');
    await touch(page, 'b0-1');
    await touch(page, 'h0');
    await touch(page, 'b0-12');
    await button(page, en.open.set(2)).tap();
    await expect.poll(async () => (await kept(page)).deal.turn).toBe(3);
    await ready(page);
    expect(problems).toEqual([]);
  });

  test('Fresh deal: all of this turn go, also those already down, and closing gives no others', async ({ page }) => {
    const problems = await open(page, ['fresh']);
    await touch(page, 'h0');
    await touch(page, 'b0-12');
    await special(page, 'fresh').tap();
    await expect(page.locator('.tb-status')).toHaveText(t.line.fresh(t.cards.fresh.name, 3));
    await button(page, t.swap(3)).tap();
    const { deal } = await kept(page);
    expect(deal.out).toEqual(DEALT.slice(8, 11));
    expect(deal.dealt.filter((c) => !DEALT.includes(c))).toHaveLength(3);
    expect(deal.boards[0][12]).toBeNull();
    await page.reload();
    await ready(page);
    expect((await kept(page)).deal.dealt).toEqual(deal.dealt);
    const names = await hand(page);
    deal.dealt.slice(8, 11).forEach((c, i) => expect(names[i]).toMatch(name(c)));
    expect(problems).toEqual([]);
  });

  test('Rewind: the last turn again, and the cards just seen come after it', async ({ page }) => {
    const problems = await open(page, ['slip', 'rewind']), seen = await hand(page);
    await special(page, 'rewind').tap();
    await expect(page.locator('.tb-key[aria-pressed="true"]')).toHaveCount(2);
    await button(page, t.goBack).tap();
    expect(await kept(page)).toMatchObject({ deal: { turn: 1, dealt: DEALT }, sleeve: { held: ['slip'] } });
    await ready(page);
    await expect(page.locator('.tb-status')).toContainText(en.open.turn(2, 5));
    const again = await hand(page);
    DEALT.slice(5, 8).forEach((c, i) => expect(again[i]).toMatch(name(c)));
    await page.waitForTimeout(1_200); // a card on its way back cannot be picked yet
    await touch(page, 'h0');
    await touch(page, 'b0-12');
    await touch(page, 'h1');
    await touch(page, 'b0-1');
    await button(page, en.open.set(2)).tap();
    await expect.poll(async () => (await kept(page)).deal.turn).toBe(2);
    await ready(page);
    expect(await hand(page)).toEqual(seen);
    expect((await kept(page)).deal.boards[0][1]).toBe('Kc');
    expect(problems).toEqual([]);
  });

  test('before the second turn they only say so', async ({ page }) => {
    const problems = await open(page, ['slip', 'found'], 0);
    await ready(page, 'h4');
    for (const card of ['slip', 'found'] as const) {
      await special(page, card).tap();
      await expect(page.locator('.tb-status')).toHaveText(t.line['later-turn'](t.cards[card].name));
      await expect(button(page, en.arrange.fill)).toBeVisible();
    }
    await special(page, 'found').tap();
    expect((await kept(page)).sleeve.held).toEqual(['slip', 'found']);
    expect(problems).toEqual([]);
  });
});

for (const lessMotion of [true, false]) test(`with the keyboard${lessMotion ? ' and less motion' : ''}: Slip, then Lost and found, then Rewind`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  if (lessMotion) await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await open(page, ['slip', 'found']);
  await special(page, 'slip').press('Enter');
  await key(page, 'b0-8').press('Enter');
  await key(page, 'b0-12').press('Enter');
  await button(page, t.move).press('Enter');
  await expect(key(page, 'b0-12')).toHaveAttribute('aria-label', /5/);
  await special(page, 'found').press('Enter');
  await key(page, 'o0').press('Enter');
  await button(page, t.takeBack).press('Enter');
  await ready(page, 'h3');
  await page.evaluate((key) => { const run = JSON.parse(localStorage.getItem(key)!); run.sleeve.held = ['rewind']; localStorage.setItem(key, JSON.stringify(run)); }, KEY);
  await page.reload();
  await ready(page, 'h3');
  await special(page, 'rewind').press('Enter');
  await button(page, t.goBack).press('Enter');
  // The card it had taken from that very turn is back in it.
  expect(await kept(page)).toMatchObject({ deal: { turn: 1, dealt: DEALT }, sleeve: { held: [] } });
  expect((await kept(page)).deal.moves).toBeUndefined();
  await ready(page);
  expect(await hand(page)).toHaveLength(3);
  expect(problems).toEqual([]);
});

test('Play alone: open face with or without them, remembered, each with its own run', async ({ page }) => {
  await page.goto(`${url}#/alone`);
  const face = page.getByRole('dialog', { name: en.menus.alone.openFace }), go = face.locator('.key'), open = (kind: string) => page.locator(`.game[data-game=${kind}]`).click();
  await open('open');
  await face.getByRole('radio', { name: en.menus.alone.special }).check();
  await go.click();
  await expect(page).toHaveURL(/#\/alone\/opensleeve$/);
  await ready(page, 'h4');
  await page.goto(`${url}#/alone`);
  await open('one');
  await expect(page.getByRole('radio', { name: en.menus.alone.plain })).toBeChecked();
  await page.keyboard.press('Escape');
  await open('open');
  await expect(face.getByRole('radio', { name: en.menus.alone.special })).toBeChecked();
  await expect(go).toHaveText(en.menus.alone.carryOnAt('hand 1/10'));
  await face.getByRole('radio', { name: en.menus.alone.plain }).check();
  await expect(go).toHaveText(en.menus.alone.start);
});
