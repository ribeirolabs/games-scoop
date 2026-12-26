import { fileURLToPath } from 'node:url';
import { devices, expect, test } from '@playwright/test';
import { createTestHarness } from 'wrangler';
import { en } from '../web/src/text/en.ts';
import type { Showdown } from '@scoop/protocol';
import { Player } from './player.ts';
import { wire, wireTo, type Wire } from './wire.ts';

const signal = en.signal, menus = en.menus;
const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };

/** Set SCOOP_URL to play on a server that is already up. Otherwise: the built site and the real worker, on a free port. "*" because every player comes from an address of their own. */
const site = process.env.SCOOP_URL;
const server = site ? null : createTestHarness({ workers: [{ configPath: fileURLToPath(new URL('../server/wrangler.jsonc', import.meta.url)), vars: { ALLOWED_ORIGINS: '*' } }] });
let wires: Wire[] = [], players: Player[] = [];

test.beforeAll(async () => {
  const port = server ? Number((await server.listen()).url.port) : 0;
  wires = await Promise.all(Array.from({ length: 4 }, () => (site ? wireTo(site) : wire(port))));
});
test.afterAll(async () => {
  for (const w of wires) w.close();
  await server?.close();
});
test.afterEach(async ({}, info) => {
  if (info.status === info.expectedStatus) return;
  for (const p of players) {
    console.log(p.name, JSON.stringify(p.view), p.problems);
    await p.page.screenshot({ path: info.outputPath(`${p.name}.png`) }).catch(() => {});
  }
});

/** The match facts, added up again from what every round showed. */
function factsFrom(rounds: Showdown[]) {
  const best = [0, 0, 0, 0], bonus = [0, 0, 0, 0], fouls = [0, 0, 0, 0];
  for (const { seats, result } of rounds)
    seats.forEach((seat, i) => {
      const { points, bonuses, status } = result.players[i]!;
      best[seat] = Math.max(best[seat]!, points);
      bonus[seat]! += bonuses.reduce((a, b) => a + b);
      if (status === 'foul' || status === 'out-of-time') fouls[seat]!++;
    });
  const most = (values: number[]) => {
    const value = Math.max(...values);
    return value ? { seats: [0, 1, 2, 3].filter((seat) => values[seat] === value), value } : null;
  };
  return { bestRound: most(best), mostBonus: most(bonus), mostFouls: most(fouls) };
}

test('four players finish a match, through lost signal, a missed clock and a reload', async ({ browser }) => {
  players = await Promise.all([
    Player.open(browser, 'Igor', wires[0]!, phone),
    Player.open(browser, 'Marina', wires[1]!, { viewport: { width: 820, height: 1180 }, hasTouch: true }),
    Player.open(browser, 'Bia', wires[2]!, { viewport: { width: 1280, height: 800 } }),
    Player.open(browser, 'Teo', wires[3]!, { ...phone, viewport: { width: 360, height: 640 } }),
  ]);
  const [igor, marina, bia, teo] = players as [Player, Player, Player, Player];
  const everyone = <T,>(what: (p: Player, i: number) => Promise<T>, who = players) => Promise.all(who.map(what));
  /** Igor and Bia play well, the others put cards wherever they fit. */
  const playHand = (round: number) => async (p: Player) => {
    await p.canArrange(round);
    if (p === igor || p === bia) await p.placeWell();
    else await p.place(13);
    await p.rowsAreNamed();
    await p.setHand();
  };

  await test.step('sit down: a new table, a code, and two invite links', async () => {
    await igor.page.goto(`${igor.wire.url}#/new`);
    await igor.nameYourself();
    await igor.button(menus.who.next).click();
    await igor.page.getByRole('group', { name: menus.table.rounds }).getByRole('radio', { name: '5', exact: true }).check();
    await igor.setClock(60);
    await igor.button(menus.table.create).click();
    const code = await igor.page.locator('.code-big').innerText();
    expect(igor.view.settings).toEqual({ rounds: 5, clock: 60, seats: 4, bonuses: true, cards: 15, open: false, turn: 30 });

    await marina.page.goto(`${marina.wire.url}#/t/${code}`);
    await expect(marina.page.getByRole('heading', { name: menus.join.invited('Igor') })).toBeVisible();
    await marina.nameYourself();
    await marina.button(menus.join.sit).click();
    await igor.sees('Marina', (v) => v.seats.length === 2);

    await bia.page.goto(`${bia.wire.url}#/join`);
    await bia.page.getByLabel(menus.join.code).fill(code.toLowerCase());
    await bia.nameYourself();
    await bia.button(menus.join.sit).click();
    await igor.sees('Bia', (v) => v.seats.length === 3);

    await teo.page.goto(`${teo.wire.url}#/t/${code}`);
    await teo.nameYourself();
    await teo.button(menus.join.sit).click();
    await everyone((p) => p.sees('four seats', (v) => v.seats.length === 4));

    for (const p of players) await expect(p.page.getByText(menus.lobby.cardsNow(13, 4))).toBeVisible(); // set to 15, which four can not have
    await everyone((p) => p.button(menus.lobby.imReady).click(), [marina, bia, teo]);
    await igor.button(menus.lobby.start).click();
  });

  await test.step('round 1: Marina is cut off for a few seconds and finds her cards as they were', async () => {
    await everyone(async (p) => { await p.canArrange(1); await p.wasDealt(13); });
    await marina.place(5);
    await igor.sees('five cards placed', () => igor.seat('Marina').placed === 5);
    await marina.rowsAreNamed();
    const { dealt } = marina.view.hand!, before = await marina.onBoard();
    expect(before.filter(Boolean)).toHaveLength(5);

    marina.wire.cut();
    await expect(marina.page.getByRole('alertdialog', { name: signal.you })).toBeVisible();
    await igor.sees('Marina without signal', () => !igor.seat('Marina').connected);
    expect(igor.seat('Marina')).toMatchObject({ away: false, heldUntil: expect.any(Number) });
    await marina.page.waitForTimeout(3_000);
    marina.wire.mend();
    await igor.sees('Marina back', () => igor.seat('Marina').connected);
    await expect(marina.page.getByRole('alertdialog')).toHaveCount(0);
    expect(marina.view.hand).toEqual({ dealt, spots: before });
    expect(await marina.onBoard()).toEqual(before);

    // Reset is under the menu, also with friends and a clock.
    const reset = igor.button(en.arrange.reset), { yes, no } = { yes: igor.page.locator('.tb-ask .tb-yes'), no: igor.button(en.arrange.keep) };
    await expect(reset).toBeDisabled();
    await igor.place(4);
    await reset.tap();
    await no.tap();
    expect((await igor.onBoard()).filter(Boolean)).toHaveLength(4);
    await marina.sees('four of Igor', () => marina.seat('Igor').placed === 4);
    await reset.tap();
    await yes.tap();
    await marina.sees('none of Igor', () => marina.seat('Igor').placed === 0);
    await igor.wasDealt(13);

    await marina.place(8);
    await marina.setHand();
    await everyone(playHand(1), [igor, bia, teo]);
    await igor.lookAtHands();
    await igor.shareRound();
    await everyone((p) => p.next(1));
  });

  await test.step('round 2: Teo is gone for over a minute', async () => {
    await teo.canArrange(2);
    await teo.place(3);
    teo.wire.cut();
    const cutAt = Date.now();
    await everyone(playHand(2), [igor, marina, bia]);
    // Everything is read before anyone presses on, because the last press deals the next round.
    await igor.sees('the showdown', (v) => v.phase === 'showdown', 75_000);
    const { seats, result } = igor.view.showdown!;
    expect(result.players[seats.indexOf(igor.seat('Teo').seat)]).toMatchObject({ status: 'sat-out', points: 0 });
    await igor.sees('Teo away', () => igor.seat('Teo').away, 75_000);
    expect(Date.now() - cutAt).toBeGreaterThan(58_000);
    await everyone((p) => p.next(2), [igor, marina, bia]);
  });

  await test.step('round 3: dealt without Teo, who comes back; Marina runs out of time', async () => {
    await everyone(async (p) => {
      await p.canArrange(3);
      await expect(p.page.getByText(menus.game.cardsNow(15, 3))).toBeVisible();
      await p.wasDealt(15);
    }, [igor, marina, bia]);
    const { total } = igor.seat('Teo');
    teo.wire.mend();
    await teo.button(signal.imBack).click();
    await igor.sees('Teo returning', () => igor.seat('Teo').returning);
    expect(teo.view.hand).toBeNull();

    // Cut again before the deal. Having said it once is enough.
    teo.wire.cut();
    await igor.sees('Teo without signal', () => !igor.seat('Teo').connected && !igor.seat('Teo').returning);
    teo.wire.mend();
    await igor.sees('Teo returning by himself', () => igor.seat('Teo').returning);

    await marina.place(12);
    await everyone(playHand(3), [igor, bia]);
    await igor.sees('the clock run out', (v) => v.phase === 'showdown', 75_000);
    const { seats, result } = igor.view.showdown!;
    expect(seats).toEqual([igor, marina, bia].map((p) => p.seat().seat));
    expect(result.players.map((p) => p.status)).toEqual(['played', 'out-of-time', 'played']);
    expect(igor.seat('Teo').total).toBe(total);
    await everyone((p) => p.next(3), [igor, marina, bia]);
  });

  await test.step('round 4: Teo is dealt in again, and the host reloads the page', async () => {
    await everyone(async (p) => { await p.canArrange(4); await p.wasDealt(13); });
    expect(igor.seat('Teo')).toMatchObject({ away: false, returning: false });
    await igor.place(4);
    await marina.sees('four cards placed', () => marina.seat('Igor').placed === 4);
    const { dealt } = igor.view.hand!, before = await igor.onBoard();
    await igor.page.reload();
    await marina.sees('the host gone', () => !marina.seat('Igor').connected || marina.view.host === igor.view.you);
    await igor.canArrange(4);
    await everyone((p) => p.sees('Igor as host again', (v) => v.host === igor.view.you && p.seat('Igor').connected));
    expect(igor.view.hand).toEqual({ dealt, spots: before });
    expect(await igor.onBoard()).toEqual(before);

    await igor.place(9);
    await igor.setHand();
    await everyone(playHand(4), [marina, bia, teo]);
    await everyone((p) => p.next(4));
  });

  await test.step('round 5, then the podium with the same numbers for everyone', async () => {
    // Bia reloads the moment her last card is down, before the client would have sent it.
    await bia.canArrange(5);
    const goal = await bia.placeWell();
    await bia.page.reload();
    await bia.canArrange(5);
    expect(bia.view.hand!.spots).toEqual(goal);
    expect(await bia.onBoard()).toEqual(goal);
    await bia.setHand();
    await everyone(playHand(5), [igor, marina, teo]);
    await everyone((p) => p.next(5));
    await everyone((p) => p.sees('the end', (v) => v.phase === 'finished'));
    const totals = Object.fromEntries(igor.view.seats.map((s) => [s.name, s.total]));
    expect(Object.values(totals).reduce((a, b) => a + b)).toBe(0);
    expect(Object.values(totals).some((n) => n !== 0)).toBe(true);
    expect([...igor.shown.keys()]).toEqual([1, 2, 3, 4, 5]);
    const facts = factsFrom([...igor.shown.values()]);
    expect(facts.mostFouls).not.toBeNull(); // Marina ran out of time in round 3
    for (const p of players) expect(p.view.facts, p.name).toEqual(facts);
    await igor.watchUntil(en.standings.playAgain);
    for (const p of players) expect(await p.finalTotals(), p.name).toEqual(totals);
    // Every hand they finished gave experience once, through all of the above.
    for (const p of players) {
      const best = Math.max(...Object.values(totals)), hands = [...p.shown.values()].flatMap(({ seats, rows, result }) => {
        const i = seats.indexOf(p.view.you), mine = result.players[i];
        return mine && rows[i] ? [10 + (mine.status === 'played' ? 5 : 0) + Math.ceil(Math.max(0, mine.points) / 2)] : [];
      });
      if (totals[p.name] === best && best > 0) hands.push(50);
      const kept = await p.page.evaluate(() => JSON.parse(localStorage.getItem('scoop.xp') ?? '{"hands":{}}') as { hands: Record<string, number> });
      expect(Object.values(kept.hands).sort(), p.name).toEqual(hands.sort());
    }
  });

  await test.step('play again: everyone back in the waiting room at zero', async () => {
    await igor.button(en.standings.playAgain).click();
    await everyone((p) => expect(p.page.getByRole('heading', { name: menus.lobby.title })).toBeAttached());
    for (const p of players) expect(p.view.seats.map((s) => [s.name, s.total])).toEqual([['Igor', 0], ['Marina', 0], ['Bia', 0], ['Teo', 0]]);
    await expect(igor.page.locator('.code-big')).toHaveText(igor.view.code);
  });

  for (const p of players) {
    expect(p.problems, p.name).toEqual([]);
    // The reading over the shoulder really happened.
    expect([...p.checked], p.name).toEqual([1, 2, 3, 4, 5]);
  }
});

test('two players: when one leaves, the other is asked, and it goes on when they are back', async ({ browser }) => {
  players = await Promise.all([
    Player.open(browser, 'Igor', wires[0]!, phone),
    Player.open(browser, 'Marina', wires[1]!, { viewport: { width: 1280, height: 800 } }),
  ]);
  const [igor, marina] = players as [Player, Player], stopped = signal.stopped;
  const both = <T,>(what: (p: Player) => Promise<T>) => Promise.all(players.map(what));
  let code = '';

  await test.step('sit down', async () => {
    await igor.page.goto(`${igor.wire.url}#/new`);
    await igor.nameYourself();
    await igor.button(menus.who.next).click();
    await igor.setClock(150);
    await igor.button(menus.table.create).click();
    code = await igor.page.locator('.code-big').innerText();
    await marina.page.goto(`${marina.wire.url}#/t/${code}`);
    await marina.nameYourself();
    await marina.button(menus.join.sit).click();
    await expect(marina.page.getByText(menus.lobby.rounds(10, '2:30'))).toBeVisible();
  });

  await test.step('the host changes the clock from the waiting room, by hand, held down and with the keyboard', async () => {
    const { less, more, clock, settings, done } = menus.table, value = igor.page.getByRole('spinbutton', { name: clock });
    await igor.button(settings).click();
    const before = marina.told;
    await igor.button(more).hover();
    await igor.page.mouse.down();
    await expect(value).toHaveText('5:00');
    await igor.page.mouse.up();
    await expect(igor.button(more)).toBeDisabled();
    await marina.sees('5:00', (v) => v.settings.clock === 300);
    expect(marina.told - before, 'one message for the whole hold, or two on a slow machine').toBeLessThanOrEqual(2);
    await value.press('Home');
    await expect(igor.button(less)).toBeDisabled();
    await value.press('ArrowUp');
    await expect(value).toHaveText('0:45');
    await marina.sees('0:45', (v) => v.settings.clock === 45);
    await igor.setClock(150);
    await igor.button(done).click(); // at once: what is still waiting to be sent goes with it
    await marina.sees('2:30', (v) => v.settings.clock === 150);
    await marina.button(menus.lobby.imReady).click();
    await igor.button(menus.lobby.start).click();
    await both((p) => p.canArrange(1));
    expect(igor.view.deadline).toBe(marina.view.deadline);
    expect(igor.view.deadline! - Date.now()).toBeGreaterThan(130_000);
  });

  await test.step('the menu shows the clock, and closing it gives the keyboard back', async () => {
    await igor.button(menus.game.menu).press('Enter');
    await expect(igor.page.getByRole('dialog').getByRole('timer')).toBeVisible();
    await expect(igor.button(menus.game.goOn)).toBeFocused();
    await igor.page.keyboard.press('Escape');
    await expect(igor.button(menus.game.menu)).toBeFocused();
  });

  await test.step('Marina leaves while arranging: the round is called off, also after a reload', async () => {
    await marina.leave();
    await expect(igor.page.getByRole('heading', { name: stopped.title })).toBeVisible();
    await expect(igor.page.getByText(stopped.off)).toBeVisible();
    expect(igor.view).toMatchObject({ phase: 'standings', deadline: null, round: 0, hand: null });
    await igor.page.reload();
    await expect(igor.button(stopped.end)).toBeVisible();
  });

  await test.step('she comes back by the same link, and the round is dealt again', async () => {
    await marina.page.goto(`${marina.wire.url}#/t/${code}`);
    await marina.button(signal.imBack).click();
    await both((p) => p.canArrange(1));
    await both(async (p) => { await p.wasDealt(15); await p.placeWell(); });
    // Nobody has set yet, so the line by the buttons is about the cards.
    await both((p) => expect(p.page.locator('.tb-status')).toHaveText(en.arrange.allPlaced(2)));
    await both((p) => p.setHand());
    await igor.sees('the showdown', (v) => v.phase === 'showdown');
  });

  await test.step('she leaves at the showdown: that round counts, and Igor ends the match', async () => {
    await marina.leave();
    await igor.watchUntil(stopped.end);
    expect(igor.view).toMatchObject({ phase: 'standings', deadline: null, round: 1 });
    const totals = igor.view.seats.map((s) => s.total);
    expect(totals[0]! + totals[1]!).toBe(0);
    await igor.button(stopped.end).click();
    await igor.sees('the end', (v) => v.phase === 'finished');
    expect(igor.view.seats.map((s) => s.total)).toEqual(totals);
    await igor.watchUntil(en.standings.playAgain);
    await igor.button(en.standings.playAgain).click();
    await expect(igor.page.locator('.code-big')).toHaveText(code);
    expect(igor.view.seats).toHaveLength(1);
  });
  for (const p of players) expect(p.problems, p.name).toEqual([]);
});
