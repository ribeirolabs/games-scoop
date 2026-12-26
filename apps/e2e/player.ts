import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import type { SeatView, ServerMessage, Showdown, TableView } from '@scoop/protocol';
import { CLOCK, emptySpots, SPOT_COUNT, type Spots } from '@scoop/rules';
import { suitOf, valueOf, type Card } from 'poker-hands';
import { legalHand } from '../../packages/engine/test/legal.ts';
import { en } from '../web/src/text/en.ts';
import { boardNames } from '../web/src/table/names.ts';
import type { Wire } from './wire.ts';

/** What the screen readers hear for a card, which is how the test finds it. */
const spoken = (card: Card) => en.arrange.aloud.card(en.cards.rank[valueOf(card)] ?? String(valueOf(card)), en.arrange.aloud.suits[suitOf(card)]);

/** One person: a browser of their own, their own wire, and someone reading over their shoulder. */
export class Player {
  /** The last table the server sent. */
  view!: TableView;
  /** Rounds in which what they were sent was checked for cards that are not theirs. */
  checked = new Set<number>();
  /** How each round of this match ended, as sent. */
  shown = new Map<number, Showdown>();
  /** How many times the server told them about the table. */
  told = 0;
  problems: string[] = [];
  readonly name: string;
  readonly page: Page;
  readonly wire: Wire;

  private constructor(name: string, page: Page, wire: Wire) {
    this.name = name;
    this.page = page;
    this.wire = wire;
    page.on('pageerror', (error) => this.problems.push(`page error: ${error.stack ?? error}`));
    page.on('crash', () => this.problems.push('the page crashed'));
    page.on('websocket', (ws) => {
      ws.on('framereceived', ({ payload }) => this.read(String(payload)));
      // What the rows are called is between a player and their own screen.
      ws.on('framesent', ({ payload }) => { if (Object.values(en.arrange.made).some((name) => String(payload).includes(name))) this.problems.push(`sent the name of a hand: ${payload}`); });
    });
  }
  static async open(browser: Browser, name: string, wire: Wire, size: BrowserContextOptions): Promise<Player> {
    const context = await browser.newContext({ ...size, proxy: wire.proxy });
    return new Player(name, await context.newPage(), wire);
  }

  private read(text: string): void {
    if (!text.startsWith('{')) return;
    const message = JSON.parse(text) as ServerMessage;
    const secret = message.type !== 'table' || message.view.phase === 'arranging';
    if (secret) {
      const mine: string[] = message.type === 'table' ? (message.view.hand?.dealt ?? []) : [];
      // Open face: also what is set for good, on boards everyone sees. Never anything of Fantasyland.
      if (message.type === 'table') for (const s of message.view.seats) if (!s.fantasy) mine.push(...(s.board ?? []).filter((c) => c !== null));
      const others = (text.match(/\b[2-9TJQKA][shdc]\b/g) ?? []).filter((card) => !mine.includes(card));
      if (others.length) this.problems.push(`was sent cards that are not theirs: ${others.join(' ')}`);
    }
    if (message.type !== 'table') return;
    // Afterwards only what was placed is shown. Nobody hears what the others left out.
    const placed = message.view.showdown?.rows.flatMap((rows) => rows?.flat() ?? []) ?? [];
    const shown = new Set(text.match(/\b[2-9TJQKA][shdc]\b/g) ?? []);
    if (!secret && [...shown].some((card) => !placed.includes(card as Card))) this.problems.push(`was sent cards nobody placed, in ${message.view.phase}`);
    if (secret) this.checked.add(message.view.round);
    const { phase, round, showdown, facts } = message.view;
    if (facts && phase !== 'finished') this.problems.push(`was told the match facts in ${phase}, round ${round}`);
    if (showdown) this.shown.set(round, showdown);
    this.view = message.view;
    this.told++;
  }

  seat(name = this.name): SeatView {
    return this.view.seats.find((s) => s.name === name)!;
  }
  /** Wait for something the server says. */
  async sees(what: string, is: (view: TableView) => boolean, timeout = 15_000): Promise<void> {
    await expect.poll(() => !!this.view && is(this.view), { message: `${this.name} sees ${what}`, timeout }).toBe(true);
  }
  button(name: string) {
    return this.page.getByRole('button', { name, exact: true });
  }
  /** The clock in the table settings, with its buttons. A press at a time, as people do. */
  async setClock(seconds: number): Promise<void> {
    const { less, more, clock } = en.menus.table, value = this.page.getByRole('spinbutton', { name: clock });
    const steps = (seconds - Number(await value.getAttribute('aria-valuenow'))) / CLOCK.step;
    for (let i = 0; i < Math.abs(steps); i++) await this.button(steps < 0 ? less : more).click();
    await expect(value).toHaveAttribute('aria-valuenow', String(seconds));
  }
  async nameYourself(): Promise<void> {
    await this.page.getByLabel(en.menus.who.name).fill(this.name);
  }

  /** How many cards everyone in this round got. Read from what they were sent and from the screen. */
  async wasDealt(each: number): Promise<void> {
    expect(this.view.hand!.dealt).toHaveLength(each);
    await expect(this.page.locator('.tb-key[data-id^="h"]')).toHaveCount(each);
  }

  // ---- Arranging

  private key(id: string) {
    return this.page.locator(`.tb-key[data-id="${id}"]`);
  }
  /** Dealt, turned over and ready to be moved. */
  async canArrange(round: number): Promise<void> {
    await this.sees(`round ${round}`, (v) => v.phase === 'arranging' && v.round === round, 90_000);
    await expect(this.page.locator('.tb-key[aria-disabled="false"]').first()).toBeAttached();
  }
  /** The first cards of the hand, a row at a time: select them, then press the row. Bottom first. */
  async place(count: number): Promise<void> {
    const left = await this.page.locator('.tb-key[data-id^="h"]').count();
    let done = 0;
    for (const row of [[8, 9, 10, 11, 12], [3, 4, 5, 6, 7], [0, 1, 2]]) {
      const board = await this.onBoard(), free = row.filter((spot) => !board[spot]), n = Math.min(free.length, count - done);
      if (!n) continue;
      for (let i = 0; i < n; i++) await this.key(`h${i}`).press('Enter');
      await this.key(`b0-${free[0]}`).press('Enter');
      done += n;
      await expect(this.page.locator('.tb-key[data-id^="h"]')).toHaveCount(left - done);
    }
  }
  /** Pick each card, then its spot, for a hand that is not a foul. Returns where they went. */
  async placeWell(): Promise<Spots> {
    const { dealt } = this.view.hand!, goal = legalHand(dealt);
    for (const [spot, card] of goal.entries()) {
      await this.page.locator(`.tb-key[data-id^="h"][aria-label="${spoken(card!)}"]`).press('Enter');
      await this.key(`b0-${spot}`).press('Enter');
    }
    await expect(this.page.locator('.tb-key[data-id^="h"]')).toHaveCount(dealt.length - SPOT_COUNT);
    await expect(this.button(en.arrange.set)).toBeEnabled(); // with cards left over or not
    return goal;
  }
  /** Through the menu, which asks. */
  async leave(): Promise<void> {
    await this.button(en.menus.game.menu).click();
    await this.button(en.menus.game.leave).click();
    await this.button(en.menus.leave.go).click();
    await expect(this.page.getByRole('navigation', { name: en.menus.home.menu })).toBeVisible();
  }
  /** The names of their rows, as a screen reader finds them, against the cards on the board. */
  async rowsAreNamed(): Promise<void> {
    const names = boardNames(await this.onBoard()), { row } = en.arrange.aloud;
    for (const [i, name] of names.entries()) await expect(this.page.getByRole('group', { name: row(en.cards.rows[i]!, name), exact: true })).toHaveCount(1);
  }
  async setHand(): Promise<void> {
    await this.button(en.arrange.set).click();
  }
  /** The cards on the board, read off the screen. */
  async onBoard(): Promise<Spots> {
    const labels = await this.page.locator('.tb-key[data-id^="b0-"]').evaluateAll((keys) => keys.map((k) => k.getAttribute('aria-label')!));
    const spots = emptySpots();
    labels.forEach((label, i) => { spots[i] = this.view.hand!.dealt.find((c) => label.endsWith(`, ${spoken(c)}`)) ?? null; });
    return spots;
  }

  // ---- After the round

  /** Hold the table to hurry the show along, until this can be pressed. */
  async watchUntil(name: string): Promise<void> {
    const { width, height } = this.page.viewportSize()!, target = this.button(name);
    await this.page.mouse.move(width / 2, height / 3);
    for (const end = Date.now() + 60_000; Date.now() < end && !(await target.isVisible());) {
      // Down again each time: the next screen has a table of its own to hold.
      await this.page.mouse.down();
      await this.page.waitForTimeout(400);
      await this.page.mouse.up();
    }
    await expect(target).toBeVisible();
  }
  /** "See the hands" in the standings, and back. */
  async lookAtHands(): Promise<void> {
    await this.watchUntil(en.standings.seeHands);
    await this.button(en.standings.seeHands).click();
    await expect(this.button(en.standings.closeHands)).toHaveAttribute('aria-expanded', 'true');
    const hands = this.page.locator(`[id="${await this.button(en.standings.closeHands).getAttribute('aria-controls')}"]`);
    await expect(hands).toBeVisible();
    await this.button(en.standings.closeHands).click();
    await expect(hands).toHaveCount(0);
    await expect(this.button(en.standings.seeHands)).toHaveAttribute('aria-expanded', 'false');
  }
  /** The picture of your round, through a share sheet that only remembers what it was given. */
  async shareRound(): Promise<void> {
    await this.page.evaluate(() => {
      const given: File[] = [];
      Object.assign(window, { given });
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(navigator, 'share', { value: async ({ files }: { files: File[] }) => { given.push(...files); }, configurable: true });
    });
    await this.button(en.share.aloud).click();
    await expect.poll(() => this.page.evaluate(async () => {
      const [file] = (window as unknown as { given: File[] }).given;
      if (!file) return null;
      const { width, height } = await createImageBitmap(file);
      return { type: file.type, width, height };
    })).toEqual({ type: 'image/png', width: 1080, height: 1350 });
  }
  async next(round: number): Promise<void> {
    expect(this.problems, this.name).toEqual([]);
    const button = round < this.view.settings.rounds ? en.standings.next(round + 1) : en.standings.toPodium;
    await this.watchUntil(button);
    await this.button(button).click();
  }
  /** The podium, read off the screen. */
  async finalTotals(): Promise<Record<string, number>> {
    const rows = this.page.locator('.st-end table tbody tr');
    await expect(rows).toHaveCount(4);
    const cells = await rows.evaluateAll((all) => all.map((row) => [row.children[1]!.textContent!, row.children[2]!.textContent!] as const));
    return Object.fromEntries(cells.map(([name, total]) => [name === en.standings.you ? this.name : name, Number(total.replace('−', '-'))]));
  }
}
