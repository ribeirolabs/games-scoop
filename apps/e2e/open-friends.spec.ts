import { fileURLToPath } from 'node:url';
import { devices, expect, test } from '@playwright/test';
import { DEFAULT_SETTINGS, FILL_ORDER, finishTurn, type Spots } from '@scoop/rules';
import type { TableView } from '@scoop/protocol';
import { createTestHarness } from 'wrangler';
import { en } from '../web/src/text/en.ts';
import { Player } from './player.ts';
import { wire, type Wire } from './wire.ts';

/** Open face on the real server: three people, a phone, a small phone and a computer. `Player` reads every message for cards that are not theirs. */
const { defaultBrowserType: _, ...phone } = devices['iPhone 13'], { menus } = en, t = en.open;
const server = createTestHarness({ workers: [{ configPath: fileURLToPath(new URL('../server/wrangler.jsonc', import.meta.url)), vars: { ALLOWED_ORIGINS: '*', OPEN_WITH_FRIENDS: 'test' } }] });
let wires: Wire[] = [], players: Player[] = [];
test.beforeAll(async () => {
  const port = Number((await server.listen()).url.port);
  wires = await Promise.all(Array.from({ length: 3 }, () => wire(port)));
});
test.afterAll(async () => {
  for (const w of wires) w.close();
  await server.close();
});
test.afterEach(async ({}, info) => {
  if (info.status === info.expectedStatus) return;
  for (const p of players) {
    console.log(p.name, JSON.stringify(p.view), p.problems);
    await p.page.screenshot({ path: info.outputPath(`${p.name}.png`) }).catch(() => {});
  }
});

const mine = (v: TableView) => v.open?.turn === v.you;
const boardOf = (p: Player, of: Player) => p.seat(of.name).board!;
const inHand = (p: Player) => p.page.locator('.tb-key[data-id^="h"]');

/** The first cards into the first free places, one at a time, and set. */
async function takeTurn(p: Player): Promise<void> {
  await p.sees('their turn', mine, 60_000);
  const { place, turn } = p.view.hand!.open!;
  await expect(p.page.locator('.tb-key[data-id="h0"][aria-disabled="false"]')).toBeAttached();
  await expect(p.page.locator('.tb-status').first()).toContainText(t.you);
  for (let i = 0; i < place; i++) {
    // Read off the screen: a card that moved goes to the server, which says nothing back.
    const board = await p.onBoard(), free = FILL_ORDER.find((spot) => !board[spot])!, before = await inHand(p).count();
    await p.page.locator('.tb-key[data-id="h0"]').press('Enter');
    await p.page.locator(`.tb-key[data-id="b0-${free}"]`).press('Enter');
    await expect(inHand(p)).toHaveCount(before - 1);
  }
  await p.button(t.set(place)).click();
  await p.sees('their turn is over', (v) => v.phase !== 'arranging' || v.hand?.open?.turn !== turn || !mine(v));
}

test('three play a round one after another, through a missed clock and lost signal, and see only what is set', async ({ browser }) => {
  players = await Promise.all([
    Player.open(browser, 'Igor', wires[0]!, phone),
    Player.open(browser, 'Marina', wires[1]!, { viewport: { width: 1280, height: 800 } }),
    Player.open(browser, 'Bia', wires[2]!, { ...phone, viewport: { width: 375, height: 553 } }),
  ]);
  const [igor, marina, bia] = players as [Player, Player, Player];

  await test.step('a table for open face', async () => {
    // Not in the menus yet. The server of this test lets one be made.
    await igor.page.goto(`${igor.wire.url}#/new`);
    await igor.nameYourself();
    await igor.button(menus.who.next).click();
    await expect(igor.button(menus.table.create)).toBeVisible();
    await expect(igor.page.getByRole('radio', { name: menus.table.openFace })).toHaveCount(0);
    const code = await igor.page.evaluate(async (settings) => ((await (await fetch('/api/tables', { method: 'POST', body: JSON.stringify({ settings }) })).json()) as { code: string }).code, { ...DEFAULT_SETTINGS, open: true, seats: 3 });
    await igor.page.goto(`${igor.wire.url}#/t/${code}`);
    await igor.button(menus.join.sit).click();
    await igor.sees('a seat', (v) => v.seats.length === 1);
    for (const p of [marina, bia]) {
      await p.page.goto(`${p.wire.url}#/t/${code}`);
      await p.nameYourself();
      await p.button(menus.join.sit).click();
      await p.sees('a seat', (v) => v.seats.length > 1);
    }
    await igor.sees('three', (v) => v.seats.length === 3);
    expect(igor.view.settings).toMatchObject({ open: true, turn: 30, seats: 3 });
    for (const p of players) await expect(p.page.getByText(`${menus.table.openFace}, ${t.form(3)}`)).toBeVisible();
    for (const p of [marina, bia]) await p.button(menus.lobby.imReady).click();
    await igor.button(menus.lobby.start).click();
  });

  await test.step('turn 1: left of the dealer first, and a set turn is on everyone’s screen', async () => {
    await marina.sees('the first turn', (v) => v.open?.turn === 1 && v.open.dealer === 0, 60_000);
    await expect(igor.page.locator('.tb-status').first()).toContainText(t.turnOf('Marina'));
    await expect(igor.page.locator('.tb-set')).toBeDisabled();
    expect(igor.view.hand!.dealt).toEqual([]);
    await takeTurn(marina);
    await igor.sees('Marina’s five', () => igor.seat('Marina').placed === 5);
    expect(boardOf(igor, marina)).toEqual(boardOf(marina, marina));
    await takeTurn(bia);
    await takeTurn(igor);
  });

  await test.step('turn 2: Marina does nothing, and her clock places two for her', async () => {
    await marina.sees('her turn', mine);
    const before = [...boardOf(marina, marina)] as Spots, dealt = marina.view.hand!.dealt.filter((c) => !before.includes(c));
    await igor.sees('seven of Marina', () => igor.seat('Marina').placed === 7, 45_000);
    expect(boardOf(igor, marina)).toEqual(finishTurn(before, { now: dealt, place: 2, least: 2 }));
    await takeTurn(bia);
    await takeTurn(igor);
  });

  await test.step('turn 3: Marina’s signal goes in the middle of her turn, and her card is where it was', async () => {
    await marina.sees('her turn', mine);
    await expect(marina.page.locator('.tb-key[data-id="h0"][aria-disabled="false"]')).toBeAttached();
    await marina.page.locator('.tb-key[data-id="h1"]').press('Enter');
    await marina.page.locator('.tb-key[data-id="b0-0"]').press('Enter');
    await expect(inHand(marina)).toHaveCount(2);
    const card = (await marina.onBoard())[0]!;
    marina.wire.cut();
    await expect(marina.page.getByRole('alertdialog', { name: en.signal.you })).toBeVisible();
    marina.wire.mend();
    await expect(marina.page.getByRole('alertdialog', { name: en.signal.you })).toHaveCount(0);
    expect((await marina.onBoard())[0]).toBe(card);
    expect(boardOf(igor, marina)[0]).toBeNull();
    const board = await marina.onBoard(), free = FILL_ORDER.find((spot) => !board[spot])!;
    await marina.page.locator('.tb-key[data-id="h0"]').press('Enter');
    await marina.page.locator(`.tb-key[data-id="b0-${free}"]`).press('Enter');
    await marina.button(t.set(2)).click();
    await igor.sees('nine of Marina', () => igor.seat('Marina').placed === 9);
    expect(boardOf(igor, marina)[0]).toBe(card);
    await takeTurn(bia);
    await takeTurn(igor);
  });

  await test.step('a friend’s board, large, and away again', async () => {
    const pixels = async () => (await igor.page.screenshot()).toString('base64'), box = igor.page.viewportSize()!;
    await marina.sees('her turn', mine);
    const at = [box.width * 0.25, 130] as const, was = await pixels();
    await igor.page.touchscreen.tap(...at);
    await igor.page.waitForTimeout(150);
    expect(await pixels()).not.toBe(was);
    await igor.page.touchscreen.tap(box.width / 2, box.height / 2);
  });

  await test.step('Bia gives up when it is not her turn, and the others go on without her', async () => {
    await bia.button(menus.game.menu).click();
    await bia.button(t.giveUp).click();
    await igor.sees('that Bia gave up', () => !!igor.seat('Bia').gaveUp);
    await bia.button(menus.game.menu).click();
    await expect(bia.button(t.giveUp)).toHaveCount(0);
    await bia.button(menus.game.goOn).click();
  });

  await test.step('the last turns, the showdown and the next round', async () => {
    for (let turn = 0; turn < 2; turn++) for (const p of [marina, igor]) await takeTurn(p);
    for (const p of players) await p.sees('the showdown', (v) => v.phase === 'showdown', 30_000);
    const { rows, result } = igor.view.showdown!;
    expect(rows.map((r) => r?.flat().length)).toEqual([13, 13, undefined]);
    expect(result.players[2]!.status).toBe('foul');
    await Promise.all(players.map((p) => p.next(1)));
    await igor.sees('round 2, with Marina dealing', (v) => v.round === 2 && v.open?.dealer === 1, 90_000);
    for (const p of players) expect(p.problems, p.name).toEqual([]);
  });
});
