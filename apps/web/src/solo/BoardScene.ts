import type { Card } from 'poker-hands';
import { evaluate, makingCards } from 'poker-hands';
import { rowOfSpot, type RowIndex } from '@scoop/rules';
import { buzz, CH, COL, CW, drawCard, feel, newCard, S, stepCard, type CardBody, type Scene, type Stage } from '../kit/index.ts';
import { drawBoard } from '../rooms/draw.ts';
import { room } from '../rooms/rooms.ts';
import { drawBanner, slam, type Banner } from './banner.ts';
import type { BoardResult } from './run.ts';

/** What the page is told, so its words appear with the cards. */
export interface Progress {
  /** How many rows have been read out, across all boards. */
  rows: number;
  stage: 'reading' | 'record' | 'done';
}
export interface Place { id: Card; board: number; spot: number; grey: boolean }

/**
 * The boards after a hand. The page lays out empty spots and words; this draws the table and the cards into those spots,
 * wherever they are. Elements are found by `data-felt="0"` and `data-row="0-2"` (board, row).
 */
export class BoardScene implements Scene {
  private stage!: Stage;
  private cards: (CardBody & { board: number; spot: number })[] = [];
  private banner: Banner | null = null;
  private hurry = true;

  constructor(
    private readonly page: () => HTMLElement | null,
    private readonly boards: BoardResult[],
    /** The words to slam down when a record falls. */
    private readonly record: string | null,
    private readonly tell: (p: Progress) => void,
  ) {}

  enter(stage: Stage): void {
    this.stage = stage;
    this.boards.forEach((b, board) => b.spots.forEach((id, spot) => {
      if (!id) return;
      const c = Object.assign(newCard(id, 0, 0), { board, spot });
      c.f = c.tf = 1;
      this.cards.push(c);
    }));
    this.aim();
    for (const c of this.cards) { c.x = c.tx; c.y = c.ty + 26; c.s = c.ts * 0.94; }
    void this.play();
  }
  leave(): void { this.hurry = false; }
  canHurry(): boolean { return this.hurry; }

  private async play(): Promise<void> {
    const s = this.stage, wait = (ms: number) => s.wait(ms);
    let note = 0, rows = 0;
    await wait(320);
    for (const [k, b] of this.boards.entries()) {
      const mine = this.cards.filter((c) => c.board === k);
      if (b.status !== 'played') {
        b.status === 'foul' ? S.foul() : S.up();
        s.jolt(9);
        buzz([40, 30, 40]);
        for (const c of mine) { c.tgrey = 1; c.tr = (Math.random() - 0.5) * 0.18 * feel().tilt; c.vy += 120; }
        rows += 3;
        this.tell({ rows, stage: 'reading' });
        await wait(620);
        continue;
      }
      for (const row of [0, 1, 2] as const) {
        const bonus = b.bonuses[row];
        for (const c of this.making(k, row)) {
          this.hop(c, 1 + bonus / 14);
          S.tick(note++);
          await wait(bonus ? 85 : 55);
        }
        this.tell({ rows: ++rows, stage: 'reading' });
        if (bonus) this.pay(k, row, bonus);
        await wait(bonus >= 12 ? 620 : bonus ? 430 : 200);
      }
    }
    if (this.record) {
      this.tell({ rows, stage: 'record' });
      await this.celebrate(this.record);
    }
    this.hurry = false;
    this.tell({ rows, stage: 'done' });
  }

  private pay(board: number, row: RowIndex, bonus: number): void {
    const s = this.stage, at = this.rowBox(board, row);
    S.bonus(bonus);
    buzz(bonus >= 12 ? 40 : 14);
    if (at) s.spark(at.x + at.w / 2, at.y + at.h / 2, 6 + bonus * 1.6, [COL.lit, COL.gold, COL.cream], bonus >= 12 ? 1.3 : 0.8);
    if (bonus < 12) return;
    s.jolt(Math.min(14, 5 + bonus / 4));
    s.hold(feel().stop);
  }

  private async celebrate(text: string): Promise<void> {
    await slam(this.stage, this.bannerY, (this.banner = { text, t: -1, gone: 0 }), () => {
      for (const c of this.cards) if (!c.tgrey) { c.vy -= 110 + Math.random() * 80; c.vr += (Math.random() - 0.5) * 4 * feel().tilt; }
    });
    this.banner = null;
  }

  /**
   * Sends every card to a new place, or back. The same cards travel. A card asked for twice gets a copy, for showing two
   * arrangements next to each other. Cards with no place leave the table.
   */
  place(places: readonly Place[]): void {
    if (!this.stage) return;
    const left = [...this.cards];
    let moved = 0;
    const next = places.map((p) => {
      const at = left.findIndex((c) => c.id === p.id);
      let c = left.splice(at < 0 ? left.length : at, 1)[0];
      if (!c) {
        const twin = this.cards.find((x) => x.id === p.id);
        c = Object.assign(newCard(p.id, twin?.x ?? this.stage.ox, twin?.y ?? this.stage.H + 90), { board: -1, spot: 0 });
        c.f = c.tf = 1;
        c.s = twin?.s ?? 0.6;
      }
      if (c.board !== p.board || c.spot !== p.spot) {
        c.vy -= (110 + (moved % 5) * 20) * feel().tilt;
        c.z = 20 + moved++;
      }
      return Object.assign(c, { board: p.board, spot: p.spot, tgrey: p.grey ? 1 : 0, tr: 0 });
    });
    for (const c of left) Object.assign(c, { board: -1, tx: this.stage.ox, ty: this.stage.H + 160, z: 0 });
    this.cards = [...left, ...next];
    if (moved) S.sweep();
  }

  private making(board: number, row: RowIndex): CardBody[] {
    const mine = this.cards.filter((c) => c.board === board && rowOfSpot(c.spot) === row).sort((a, b) => a.spot - b.spot);
    const ids = mine.map((c) => c.id!);
    if (evaluate(ids).kind === 'high-card') return [];
    const made = makingCards(ids);
    return mine.filter((c) => made.includes(c.id!));
  }
  private hop(c: CardBody, power: number): void {
    c.vy -= feel().hop * 16 * power;
    c.vs += 1.6 * power;
    c.vr += (Math.random() - 0.5) * 3 * feel().tilt;
  }

  // ---------- where things are, from the page
  private box(of: string): { x: number; y: number; w: number; h: number } | null {
    const el = this.page()?.querySelector(of), s = this.stage;
    if (!el) return null;
    const r = el.getBoundingClientRect(), c = s.canvas.getBoundingClientRect(), k = s.W / c.width;
    return { x: (r.left - c.left) * k, y: (r.top - c.top) * k, w: r.width * k, h: r.height * k };
  }
  private rowBox = (board: number, row: RowIndex) => this.box(`[data-row="${board}-${row}"]`);
  private aim(): void {
    const rows = new Map<string, ReturnType<typeof this.rowBox>>();
    for (const c of this.cards) {
      if (c.board < 0) continue;
      const row = rowOfSpot(c.spot), key = `${c.board}-${row}`;
      if (!rows.has(key)) rows.set(key, this.rowBox(c.board, row));
      const at = rows.get(key);
      if (!at) continue;
      const step = at.w / 5, i = row === 0 ? c.spot + 1 : (c.spot - 3) % 5;
      c.tx = at.x + step * (i + 0.5);
      c.ty = at.y + at.h / 2;
      c.ts = Math.min((step - 5) / CW, at.h / (CH + 5));
    }
  }
  private bannerY = () => {
    const a = this.box('[data-felt="0"]'), b = this.box(`[data-felt="${this.boards.length - 1}"]`);
    return a && b ? (a.y + b.y + b.h) / 2 : this.stage.H * 0.4;
  };

  // ---------- running
  step(dt: number): void {
    for (const c of this.cards) stepCard(c, dt);
  }
  draw(): void {
    const s = this.stage;
    this.aim();
    s.cover(COL.night);
    this.page()?.querySelectorAll('[data-felt]').forEach((el) => {
      const b = this.box(`[data-felt="${(el as HTMLElement).dataset.felt}"]`);
      if (b) this.felt(b.x, b.y, b.w, b.h);
    });
    for (const c of [...this.cards].sort((a, b) => a.z - b.z)) drawCard(s, c);
    s.drawDark();
    if (this.banner) drawBanner(s, this.banner, this.bannerY());
    s.drawBits();
    s.drawPops();
  }
  private felt(x: number, y: number, w: number, h: number): void {
    const s = this.stage, r = 6;
    if (room().scenery) return drawBoard(s, x, y, w, h);
    s.box(x, y - r, w, h + r * 2, COL.wood);
    s.box(x - r, y, w + r * 2, h, COL.wood);
    s.box(x, y + h, w, r, COL.wood2);
    s.box(x, y, w, h, '#591c35');
    s.box(x + 3, y + 3, w - 6, h - 6, '#a8505f');
    s.box(x + 6, y + 6, w - 12, h - 12, COL.felt);
  }
}
