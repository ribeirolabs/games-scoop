import type { Page } from '@playwright/test';

export const FPS = 60;
const ROWS = [[0, 1, 2], [3, 4, 5, 6, 7], [8, 9, 10, 11, 12]] as const;
type RowIndex = 0 | 1 | 2;
export type Shoot = (page: Page) => Promise<void>;

/** A pair of eyes and one thumb. Everything it does takes time, and every bit of time is a picture. */
export class Player {
  private x = 300;
  private y = 640;
  private down = false;
  private seen = 0;
  private idle = 0;
  private seed: number;
  frames = 0;
  /** Under 1 moves the thumb faster. */
  pace = 1;
  readonly page: Page;
  private readonly shoot: Shoot;

  constructor(page: Page, shoot: Shoot, seed: number) {
    this.page = page;
    this.shoot = shoot;
    this.seed = seed * 7919 + 1;
  }

  /** Between `low` and `high`, never quite the same. */
  private some(low: number, high: number): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return low + ((high - low) * this.seed) / 2147483647;
  }
  private async frame(): Promise<void> {
    // The mark goes when the thumb rests, and comes back a little before it is needed.
    this.idle = this.down ? 0 : this.idle + 1;
    this.seen = Math.max(0, Math.min(1, this.seen + (this.idle > 22 ? -0.08 : 0.2)));
    await this.page.evaluate(([ms, hand]) => (window as never as { filming: { step(ms: number, hand: object): Promise<void> } }).filming.step(ms, hand), [1000 / FPS, { x: this.x, y: this.y, down: this.down, seen: this.seen }] as const);
    await this.shoot(this.page);
    this.frames++;
  }
  async wait(ms: number): Promise<void> {
    for (let i = Math.round((ms * FPS) / 1000); i > 0; i--) await this.frame();
  }
  think(low: number, high = low * 1.5): Promise<void> { return this.wait(this.some(low, high) * this.pace); }
  /** Watches until something is there. */
  async until(there: () => boolean, most = 40_000): Promise<void> {
    for (let ms = 0; !(await this.page.evaluate(there)); ms += 100) {
      if (ms > most) throw new Error(`Waited too long for ${there}`);
      await this.wait(100);
    }
  }

  // ---------- the thumb
  private async glide(x: number, y: number, ms?: number): Promise<void> {
    const [x0, y0] = [this.x, this.y], far = Math.hypot(x - x0, y - y0), n = Math.max(4, Math.round(((ms ?? this.some(110, 150) + far * 0.55) * this.pace * FPS) / 1000)), bend = this.some(-0.08, 0.08);
    for (let i = 1; i <= n; i++) {
      const t = i / n, k = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, arc = Math.sin(Math.PI * k) * bend;
      this.x = x0 + (x - x0) * k - (y - y0) * arc;
      this.y = y0 + (y - y0) * k + (x - x0) * arc;
      this.idle = 0;
      await this.page.mouse.move(this.x, this.y);
      await this.frame();
    }
  }
  private async press(ms = this.some(50, 85) * this.pace): Promise<void> {
    this.down = true;
    await this.page.mouse.down();
    await this.wait(ms);
    await this.page.mouse.up();
    this.down = false;
    await this.wait(this.some(20, 60) * this.pace);
  }
  async tap(x: number, y: number): Promise<void> {
    await this.glide(x + this.some(-3, 3), y + this.some(-3, 3));
    await this.press();
  }
  /** Down here, up there. */
  private async drag(x: number, y: number, toX: number, toY: number): Promise<void> {
    await this.glide(x, y);
    this.down = true;
    await this.page.mouse.down();
    await this.wait(70);
    await this.glide(toX, toY, this.some(420, 560));
    await this.wait(this.some(90, 200));
    await this.page.mouse.up();
    this.down = false;
    await this.wait(60);
  }
  async button(words: string): Promise<void> {
    const box = await this.page.evaluate((say) => {
      const all = [...document.querySelectorAll<HTMLElement>('button, a, label')].filter((b) => !b.classList.contains('tb-key') && (b.innerText.trim() === say || b.ariaLabel === say || b.innerText.trim().startsWith(`${say}\n`)));
      const r = all.at(-1)?.getBoundingClientRect();
      return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, words);
    if (!box) throw new Error(`No button ${words}: ${await this.page.evaluate(() => [...document.querySelectorAll('button, a')].map((b) => (b as HTMLElement).innerText).join(' / '))}`);
    await this.tap(box.x, box.y);
  }

  // ---------- the cards
  /** Every spot and card that can be touched, as the game tells a screen reader. */
  private async table(): Promise<{ hand: { card: string; x: number; y: number }[]; spots: { card: string | null; x: number; y: number }[] }> {
    return this.page.evaluate(() => {
      const code = (say: string) => { const m = /(\w+) of (\w+)/.exec(say); return m && `${{ Ace: 'A', King: 'K', Queen: 'Q', Jack: 'J', 10: 'T' }[m[1]!] ?? m[1]}${m[2]![0]!.toLowerCase()}`; };
      const at = (b: HTMLElement) => { const r = b.getBoundingClientRect(); return { card: code(b.getAttribute('aria-label')!), x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; };
      const keys = [...document.querySelectorAll<HTMLElement>('.tb-key[data-id]')];
      return {
        // The next card covers the right side of each, so aim left of the middle.
        hand: keys.filter((b) => /^h\d/.test(b.dataset.id!)).map(at).map((c) => ({ card: c.card!, x: c.x - c.w * 0.2, y: c.y - 14 })),
        spots: keys.filter((b) => /^b\d/.test(b.dataset.id!)).map(at),
      };
    });
  }
  /** Picks up these cards from the hand one by one and puts them in a row. */
  async place(row: RowIndex, cards: readonly string[], how: 'tap' | 'drag' = 'tap', wrong?: string): Promise<void> {
    let { hand } = await this.table();
    const order = hand.filter((c) => cards.includes(c.card)), slip = wrong ? hand.find((c) => c.card === wrong) : undefined;
    if (order.length !== cards.length) throw new Error(`Not in the hand: ${cards}`);
    if (how === 'drag' && order.length === 1) {
      const { spots } = await this.table(), to = spots[ROWS[row].find((s) => !spots[s]!.card)!]!;
      return this.drag(order[0]!.x, order[0]!.y, to.x, to.y);
    }
    for (const [i, c] of order.entries()) {
      if (slip && i === order.length - 1) {
        await this.tap(slip.x, slip.y);
        await this.think(420, 700);
        await this.tap(slip.x, slip.y);
      }
      await this.tap(c.x, c.y);
      if (this.some(0, 1) < 0.25) await this.think(90, 260);
    }
    await this.think(60, 160);
    const { spots } = await this.table(), free = ROWS[row].filter((s) => !spots[s]!.card), to = spots[free[Math.floor(free.length / 2)]!]!;
    if (how === 'tap') await this.tap(to.x, to.y);
    else {
      ({ hand } = await this.table());
      const last = hand.find((c) => c.card === order.at(-1)!.card)!;
      await this.drag(last.x, last.y - 8, to.x, to.y + 12);
    }
    await this.wait(180);
  }
  /** A card from the hand changes places with one on the table. */
  async swap(card: string, spot: number): Promise<void> {
    const { hand, spots } = await this.table(), c = hand.find((h) => h.card === card)!;
    await this.tap(c.x, c.y);
    await this.think(80, 200);
    await this.tap(spots[spot]!.x, spots[spot]!.y);
    await this.wait(200);
  }
  /** One button that switches: by rank first, then by suit. */
  async sort(by: 'rank' | 'suit'): Promise<void> {
    await this.button('Sort by rank');
    if (by === 'suit') { await this.think(500, 800); await this.button('Sort by suit'); }
    await this.wait(250);
  }
  cards(): Promise<string[]> { return this.table().then(({ hand }) => hand.map((c) => c.card)); }
  /** What would be good, worked out off the screen. */
  best(dealt: string[], boards = 1): Promise<string[][]> {
    return this.page.evaluate(([cards, n]) => (window as never as { film: { best(c: string[], n: number): string[][] } }).film.best(cards, n), [dealt, boards] as const);
  }

  /** From the last card dealt to all 13 placed. */
  async arrange(style: Style = {}): Promise<void> {
    const { order = [2, 1, 0], sort, drag = [], doubt, slip, foul, quick = 1 } = style;
    await this.think(1000 * quick, 1700 * quick);
    if (sort) { await this.sort(sort); await this.think(700 * quick, 1200 * quick); }
    const [spots] = await this.best(await this.cards()), rows = ROWS.map((r) => r.map((s) => spots![s]!));
    if (foul) [rows[1], rows[2]] = [rows[2]!, rows[1]!];
    let fix: (() => Promise<void>) | null = null;
    for (const row of order) {
      let cards = rows[row]!;
      if (doubt === row) {
        // Puts one card there that does not belong, looks at it, and changes it.
        const kept = rows.flat(), spare = (await this.cards()).filter((c) => !kept.includes(c))[0]!, out = cards.at(-1)!;
        cards = [...cards.slice(0, -1), spare];
        fix = async () => { await this.think(900, 1500); await this.swap(out, (await this.spotOf(spare))!); };
      }
      const hand = await this.cards();
      await this.place(row, cards, drag.includes(row) ? 'drag' : 'tap', slip === row ? hand.find((c) => !cards.includes(c)) : undefined);
      if (fix) { await fix(); fix = null; }
      await this.think(500 * quick, 1100 * quick);
    }
  }
  private async spotOf(card: string): Promise<number | undefined> { return (await this.table()).spots.findIndex((s) => s.card === card); }
}

export interface Style {
  order?: RowIndex[];
  sort?: 'rank' | 'suit';
  /** Rows filled by dragging. */
  drag?: RowIndex[];
  /** A row with a wrong card in it at first. */
  doubt?: RowIndex;
  /** A row for which a wrong card is picked up and put down again. */
  slip?: RowIndex;
  /** The stronger five goes in the middle. */
  foul?: boolean;
  /** Under 1 is faster. */
  quick?: number;
}
