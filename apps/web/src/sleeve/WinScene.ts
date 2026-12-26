import { RARITY, SLEEVE, type Special } from '@scoop/rules';
import { buzz, COL, feel, newCard, S, stepCard, type CardBody, type Scene, type Stage } from '../kit/index.ts';
import { text } from '../text/index.ts';
import { isNew, meet } from './met.ts';
import { calm, drawRays, drawSpecial, SH, SPARKS, SW } from './draw.ts';

/** `meter`: the points still run along the table's edge. `pick`: face down. `open`: turned over, and a tap goes on. `third`: one has to go. */
export type WinPhase = 'meter' | 'pick' | 'open' | 'third' | 'gone';
export interface WinView {
  phase: WinPhase;
  /** Where the three cards are, in CSS pixels from the top left: buttons go over them. */
  boxes: { left: number; top: number; width: number; height: number }[];
  /** The one that is to go, once chosen. */
  away: number | null;
}
export interface Win { mark: number; offered: readonly (Special | null)[]; picked: number | null; held: readonly Special[] }

/** How long an opened card stands before the game goes on by itself, ms. Longer words take longer to read, and so does a card never met before. */
const READ = 1100, LETTER = 14, BLANK = 900, NEW = 2600, NEW_BLANK = 1200;
const readFor = (card: Special | null): number => (card ? (isNew(card) ? NEW : READ + text.sleeve.cards[card].does.length * LETTER) : isNew(card) ? NEW_BLANK : BLANK);
const big = 180 / SW, beside = 92 / SW, three = 115 / SW;
/** What the card you picked is worth in sparks and sound. */
const GRAND = { common: 4, medium: 8, rare: 14 };

/** Cards to pick from, over the darkened table. Everything it says was settled before it began. */
export class WinScene implements Scene {
  private stage: Stage = undefined!;
  private cards: CardBody[] = [];
  /** In `third`: the ones you hold, left and right of the new one. */
  private mine: CardBody[] = [];
  private phase: WinPhase = 'meter';
  private away: number | null = null;
  private picked: number | null;
  /** Stage time the title fell, once it did. */
  private titleAt: number | null = null;
  private rays = 0;
  private raysTo = 0;
  private title = '';
  /** The mark was passed. `[x, y]` when that was before this was on the screen. */
  private passed: true | [number, number] | null = null;
  /** Goes up when a wait under way no longer matters. */
  private round = 0;
  /** Stage time the picked card began to turn. */
  private turnedAt = -9;

  constructor(private readonly win: Win, private readonly on: { pick(at: number): void; keep(away: number | null): void; tell(view: WinView): void }, private readonly begun: boolean) {
    this.picked = win.picked;
  }

  enter(stage: Stage): void {
    this.stage = stage;
    const { cx } = this.at();
    this.cards = this.win.offered.map((_, i) => Object.assign(newCard(null, cx + (i - 1) * 128, -SH), { s: 1, z: i }));
    if (this.picked !== null) { this.comeBack(); return; }
    if (this.begun) void this.start();
    // The points may stand past the mark already, as after a look at the home page. Then nothing will pass it.
    else void stage.wait(1000).then(() => this.start());
    if (Array.isArray(this.passed)) { const [x, y] = this.passed; this.passed = null; this.burst(x, y); }
    this.tell();
  }
  /** The points passed the mark, there on the screen. In CSS pixels. */
  burst(x: number, y: number): void {
    if (this.passed || this.titleAt !== null) return;
    if (!this.stage) { this.passed = [x, y]; return; }
    this.passed = true;
    const s = this.stage, k = s.W / s.canvas.getBoundingClientRect().width;
    S.level(false);
    buzz(24);
    s.spark(x * k, y * k, 34, SPARKS, 0.9);
    void s.wait(calm() ? 120 : 260).then(() => this.start());
  }
  /** Without waiting for the meter any longer. */
  async start(): Promise<void> {
    const s = this.stage;
    if (this.titleAt !== null) return;
    this.phase = 'pick';
    this.title = text.sleeve.past(this.win.mark);
    s.darkTo = 0.8;
    this.raysTo = 0.1;
    this.titleAt = s.T;
    this.tell();
    await s.wait(calm() ? 0 : 110);
    this.cards.forEach((c, i) => void this.fall(c, i));
  }
  private async fall(c: CardBody, i: number): Promise<void> {
    const s = this.stage, { cx, cy } = this.at(), quiet = calm();
    if (!quiet) await s.wait(i * 80);
    if (this.phase !== 'pick') return;
    this.place(c, cx + (i - 1) * 128, cy + (i === 1 ? -8 : 14), (i - 1) * 0.12, 1);
    if (quiet) { if (!i) S.land(0); return; }
    c.vy = 2600;
    await s.wait(110);
    S.land(i);
    buzz(12);
    s.jolt(6);
    c.vs -= 2;
    s.spark(c.tx, c.ty + SH / 2, 5, SPARKS, 0.5);
  }
  private place(c: CardBody, x: number, y: number, r: number, scale: number): void {
    Object.assign(c, { tx: x, ty: y, tr: r, ts: scale });
    if (calm()) Object.assign(c, { x, y, r, s: scale, vx: 0, vy: 0, vr: 0, vs: 0 });
  }

  // ---------- one of the three
  pick(at: number): void {
    if (this.phase !== 'pick' || !this.cards[at]) return;
    this.on.pick(at); // kept before anyone sees what it is
    this.picked = at;
    this.phase = 'open';
    this.turnedAt = this.stage.T;
    this.spread();
    S.flip();
    buzz(10);
    void this.opened(++this.round);
  }
  private get card(): Special | null { return this.picked === null ? null : this.win.offered[this.picked]!; }
  /** The picked one large in the middle, the others beside it. */
  private spread(): void {
    const { cx, cy } = this.at(), at = this.picked!;
    let side = -1;
    this.cards.forEach((c, i) => {
      if (i === at) { this.place(c, cx, cy, -0.035, big); c.z = 9; c.tf = 1; if (calm()) c.f = 1; return; }
      this.place(c, cx + side * 144, cy + 24, side * 0.157, beside);
      side = 1;
    });
    this.tell();
  }
  private async opened(round: number): Promise<void> {
    const s = this.stage, { cx, cy } = this.at(), card = this.card, worth = card ? GRAND[RARITY[card]] : 0;
    await s.wait(calm() ? 60 : 170);
    if (this.round !== round) return;
    if (card) {
      S.bonus(worth);
      s.spark(cx, cy, 24 + worth * 3, SPARKS, 1 + worth / 20);
      this.raysTo = 0.18;
      if (worth >= 14) { s.jolt(7); s.flare(0.2); s.hold(feel().stop); buzz([20, 30, 40]); }
    } else this.raysTo = 0;
    await s.wait(calm() ? 60 : 200);
    // What you missed.
    this.cards.forEach((c, i) => { if (i !== this.picked) { c.tf = 1; if (calm()) c.f = 1; } });
    await s.wait(readFor(card));
    if (this.round === round) this.goOn();
  }
  /** The app was closed on an opened card. */
  private comeBack(): void {
    const s = this.stage;
    this.phase = 'open';
    this.title = text.sleeve.past(this.win.mark);
    this.titleAt = s.T - 1;
    s.dark = s.darkTo = 0.8;
    this.rays = this.raysTo = this.card ? 0.18 : 0;
    this.spread();
    for (const c of this.cards) Object.assign(c, { x: c.tx, y: c.ty, r: c.tr, s: c.ts, f: 1, tf: 1 });
    const round = ++this.round;
    void s.wait(readFor(this.card)).then(() => { if (this.round === round) this.goOn(); });
  }
  /** Any tap while it lies open. Not the second half of a double tap, or nobody would see what it was. */
  skip(): void {
    if (this.phase === 'meter') void this.start();
    else if (this.stage.T - this.turnedAt > 0.3) this.goOn();
  }
  private goOn(): void {
    if (this.phase !== 'open') return;
    this.round++;
    meet(this.card);
    if (this.card && this.win.held.length >= SLEEVE.held) return this.askWhich();
    this.end(null);
  }
  private end(away: number | null): void {
    this.phase = 'gone';
    this.on.keep(away);
  }

  // ---------- a third one
  private askWhich(): void {
    const s = this.stage, { cx } = this.at();
    this.phase = 'third';
    this.title = text.sleeve.keepTwo;
    this.titleAt = s.T;
    this.raysTo = 0.12;
    this.cards = this.cards.filter((_, i) => i === this.picked);
    this.mine = this.win.held.map((_, i) => Object.assign(newCard(null, cx - 130 + i * 260, s.H + SH), { f: 1, tf: 1, s: 1 }));
    this.row();
    S.pick();
    this.tell();
  }
  /** The held ones first, and then the new one. That is how they are counted, and not how they lie. */
  private get all(): CardBody[] { return [...this.mine, this.cards[0]!]; }
  private row(): void {
    const { cx, cy } = this.at();
    this.all.forEach((c, i) => {
      const fresh = i === this.mine.length, side = fresh ? 0 : i ? 1 : -1, gone = i === this.away;
      this.place(c, cx + side * 128, cy + (fresh ? -18 : 6) + (gone ? 32 : 0), gone ? 0.24 : side * 0.087, gone ? three * 0.9 : three);
    });
  }
  choose(at: number): void {
    if (this.phase !== 'third' || at === this.away) return;
    this.away = at;
    S.drop();
    buzz(8);
    this.row();
    this.tell();
  }
  async throwAway(): Promise<void> {
    const s = this.stage, { away } = this;
    if (this.phase !== 'third' || away === null) return;
    this.phase = 'gone';
    this.tell();
    S.sweep();
    if (!calm()) {
      const c = this.all[away]!;
      Object.assign(c, { ty: s.H + SH * 2, tr: 0.9 });
      c.vy = -260;
      await s.wait(230);
    }
    this.end(away);
  }

  // ---------- where things are
  private at(): { cx: number; cy: number } { return { cx: this.stage.W / 2, cy: this.stage.H * 0.49 }; }
  layout(): void {
    if (!this.cards.length) return;
    const { cx, cy } = this.at();
    if (this.phase === 'third') this.row();
    else if (this.phase === 'open') this.spread();
    else if (this.phase === 'pick') this.cards.forEach((c, i) => { if (c.ty > 0) this.place(c, cx + (i - 1) * 128, cy + (i === 1 ? -8 : 14), (i - 1) * 0.12, 1); });
    this.tell();
  }
  private tell(): void {
    const k = this.stage.canvas.getBoundingClientRect().width / this.stage.W, { cx, cy } = this.at(), w = (this.phase === 'third' ? three : 1) * SW, h = (w * SH) / SW;
    const middles = this.phase === 'third' ? [cx - 128, cx + 128, cx] : [cx - 128, cx, cx + 128];
    this.on.tell({ phase: this.phase, away: this.away, boxes: middles.map((x) => ({ left: (x - w / 2) * k, top: (cy - h / 2) * k, width: w * k, height: (h + 12) * k })) });
  }

  // ---------- running
  step(dt: number): void {
    for (const c of [...this.cards, ...this.mine]) stepCard(c, dt);
    this.rays += (this.raysTo - this.rays) * Math.min(1, dt * 6);
  }
  draw(): void {
    const s = this.stage, g = s.g, { cx, cy } = this.at(), quiet = calm();
    g.clearRect(-60, -60, s.W + 120, s.H + 120);
    s.drawDark();
    if (!quiet) drawRays(s, cx, cy, Math.hypot(s.W, s.H) * 0.62, this.rays);
    const third = this.phase === 'third' || (this.phase === 'gone' && this.mine.length > 0), open = this.phase === 'open' || (this.phase === 'gone' && !third);
    if (this.titleAt !== null) this.drawTitle(this.titleAt, cx, Math.max(56, cy - (open ? 249 : 215)));
    const others = third ? this.mine : this.cards.filter((_, i) => i !== this.picked);
    others.forEach((c, i) => {
      const card = third ? this.win.held[i]! : this.win.offered.filter((_, k) => k !== this.picked)[i]!;
      drawSpecial(s, c, card, { dim: third ? (i === this.away ? 0.55 : 0) : open ? 0.45 : 0 });
    });
    const mine = third ? this.cards[0] : this.picked === null ? undefined : this.cards[this.picked];
    if (mine) drawSpecial(s, mine, this.card, { glow: this.card && !quiet && this.away !== this.mine.length ? 1 : 0, dim: third && this.away === this.mine.length ? 0.55 : 0 });
    if (third) this.drawThird(cx, cy);
    else if (open) this.drawNames(this.card ? text.sleeve.cards[this.card] : text.sleeve.blank, cx, cy + (big * SH) / 2 + 38);
    else if (this.phase === 'pick') s.text(text.sleeve.pick, cx, cy + SH / 2 + 64, 30, COL.cream);
    s.drawBits();
  }
  private drawThird(cx: number, cy: number): void {
    const s = this.stage, low = cy + (three * SH) / 2 + 58;
    s.text(text.sleeve.fresh, cx, cy - 18 - (three * SH) / 2 - 22, 24, COL.lit);
    if (this.away === null) return this.lines(text.sleeve.canHold, cx, low, 22, COL.lilac);
    this.drawNames(text.sleeve.cards[this.away < this.mine.length ? this.win.held[this.away]! : this.card!], cx, low);
  }
  private drawNames({ name, does }: { name: string; does: string }, x: number, y: number): void {
    this.stage.text(name, x, y, 36, COL.cream);
    this.lines(does, x, y + 36, 24, COL.lilac);
  }
  /** Over as many lines as it takes, the first at `y`. */
  private lines(t: string, x: number, y: number, size: number, colour: string): void {
    const s = this.stage, most = Math.min(s.W - 32, 460), rows: string[] = [];
    s.g.font = `${size}px 'Jersey 10', monospace`;
    for (const word of t.split(' ')) {
      const last = rows.at(-1), next = last === undefined ? word : `${last} ${word}`;
      if (last === undefined || s.g.measureText(next).width > most) rows.push(word); else rows[rows.length - 1] = next;
    }
    rows.forEach((row, i) => s.text(row, x, y + i * size * 1.1, size, colour));
  }
  private drawTitle(since: number, x: number, y: number): void {
    const s = this.stage, g = s.g, t = s.T - since, fall = Math.min(1, t / 0.16), after = t - 0.16;
    const bounce = after > 0 && !calm() ? Math.exp(-after * 9) * Math.cos(after * 26) * 0.12 : 0;
    g.save();
    g.globalAlpha = calm() ? 1 : fall;
    g.translate(x, y);
    const k = (calm() ? 1 : 2 - fall) + bounce;
    g.scale(k, k);
    s.text(this.title, 0, 0, 62, COL.lit, { big: true, shadow: '#0c0812', depth: 4 });
    g.restore();
  }
}
