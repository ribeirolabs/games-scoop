import type { SeatIndex, SeatView } from '@scoop/protocol';
import { buzz, COL, faceSprite, feel, px, S, sprite, still, type Scene, type Stage } from '../../kit/index.ts';
import { drawRim, drawSlab } from '../../rooms/draw.ts';
import { room } from '../../rooms/rooms.ts';
import { settings } from '../../settings.ts';
import { signed, text } from '../../text/index.ts';
import { at, FADED, fit, widthOf } from './draw.ts';
import { reveals, type Podium } from './order.ts';
import { isOut, nameOf, winnerTitle } from './words.ts';

interface Block extends Podium {
  label: string;
  /** Where it stands, counted in blocks from the middle. */
  col: number;
  h: number; vh: number; th: number;
  /** How squashed the portrait is. */
  sq: number;
  shown: number;
  shocked: boolean;
}
const TALL = [1, 0.72, 0.52, 0.34];
/** The winner stands next to second, third to the right, fourth at the end. */
const COLUMNS: Record<number, number[]> = { 1: [0], 2: [0.5, -0.5], 3: [0, -1, 1], 4: [-0.5, -1.5, 0.5, 1.5] };
const BASE = 22;

/** From last place to first, a drumroll in the dark, then the crown, confetti and the cat. From `podium` in design/feel/page.html. */
export class PodiumScene implements Scene {
  done = false;
  private stage!: Stage;
  private blocks: Block[] = [];
  private out = new Set<SeatIndex>();
  private full = 270;
  private titleAt = 0;
  private crownAt = 0;
  private catAt = 0;
  private rain = 0;
  private readonly mine: boolean;
  private readonly title: [string, string];

  constructor(private readonly rows: readonly Podium[], private readonly you: SeatIndex, private readonly onDone: () => void) {
    this.mine = rows.some((r) => r.seat === you && r.place === 1);
    this.title = winnerTitle(rows, you);
  }

  enter(stage: Stage): void {
    this.stage = stage;
    this.done = false;
    this.titleAt = this.crownAt = this.catAt = this.rain = 0;
    const cols = COLUMNS[this.rows.length] ?? this.rows.map((_, i) => i - (this.rows.length - 1) / 2);
    this.blocks = this.rows.map((r, i) => ({ ...r, label: nameOf(r, this.you), col: cols[i]!, h: -90, vh: 0, th: -90, sq: 0, shown: 0, shocked: false }));
    void this.play();
  }

  layout(): void {
    this.full = Math.min(270, this.stage.H - 330);
    for (const b of this.blocks) if (b.th > 0) b.th = this.tall(b);
  }

  /** Away players keep their place, in grey. */
  update(seats: readonly SeatView[]): void {
    this.out = new Set(seats.filter(isOut).map((s) => s.seat));
  }

  canHurry(): boolean { return !this.done; }

  private tall(b: Block): number { return this.full * (TALL[b.place - 1] ?? 0.34); }
  private x(b: Block): number { return this.stage.ox + b.col * (this.colW + 8); }
  private get colW(): number { return Math.min(148, Math.max(84, (this.stage.W - 22) / Math.max(3, this.blocks.length) - 8)); }
  /** Portraits grow a little where there is room. */
  private get faceW(): number { return this.colW > 110 ? 72 : 58; }

  private async play(): Promise<void> {
    const { stage } = this, wait = (ms: number) => stage.wait(ms), groups = reveals(this.blocks), winners = groups.pop()!;
    await wait(350);
    for (const [k, group] of groups.entries()) {
      const place = group[0]!.place, step = 4 - place;
      for (const b of group) b.th = this.tall(b);
      S.rise(0.26, step);
      await wait(260);
      S.land(step);
      stage.jolt(3 + step);
      buzz(14);
      for (const b of group) {
        b.sq = 1;
        b.shown = stage.T;
        stage.spark(this.x(b), stage.H - 20 - b.th, 6, [COL.cream, room().rim]);
      }
      await wait(k === groups.length - 1 ? 420 : 300);
    }
    stage.darkTo = 0.4;
    S.roll();
    await wait(1080); // everyone knows, but still
    for (const b of winners) b.th = this.tall(b);
    S.rise(0.3, 5);
    await wait(290);
    stage.darkTo = 0;
    S.slam(this.mine);
    stage.jolt(this.mine ? 16 : 9);
    buzz(this.mine ? [40, 40, 90] : 30);
    stage.hold(feel().stop);
    stage.flare(0.22);
    this.titleAt = stage.T;
    for (const b of winners) {
      b.sq = 1;
      b.shown = stage.T;
      stage.spark(this.x(b), stage.H - 60 - b.th, Math.round((this.mine ? 70 : 24) / winners.length), [COL.lit, COL.gold, COL.cream, COL.red], 1.6);
    }
    for (const b of groups[0] ?? []) b.shocked = true;
    await wait(420);
    this.crownAt = stage.T;
    await wait(210);
    S.coin(6);
    S.stamp();
    for (const b of winners) b.sq = 0.7;
    stage.jolt(4);
    this.rain = this.mine ? 1 : 0.25;
    await wait(500);
    this.catAt = stage.T;
    S.cat();
    await wait(1500);
    this.done = true;
    this.onDone();
  }

  step(dt: number): void {
    const { stage } = this;
    for (const b of this.blocks) {
      b.vh += ((b.th - b.h) * 330 - b.vh * 27) * dt;
      b.h += b.vh * dt;
      b.sq *= Math.exp(-9 * dt);
    }
    const rain = still ? 0 : this.rain * (settings().lessMotion ? feel().spark : 1);
    if (Math.random() < rain * dt * 34) {
      stage.bits.push({
        x: Math.random() * stage.W, y: -6, vx: (Math.random() - 0.5) * 60, vy: 20, l: 2.2, soft: true,
        c: [COL.lit, COL.gold, COL.cream, COL.red, '#6ea6e0'][(Math.random() * 5) | 0]!, s: Math.random() < 0.3 ? 8 : 4,
      });
    }
  }

  draw(): void {
    const { stage } = this, { g, W, H } = stage;
    if (room().scenery) {
      stage.cover(room().tone.base);
      drawSlab(stage, 0, false);
      stage.box(-40, H - BASE, W + 80, 80, COL.night);
      drawRim(stage, -40, H - BASE, W + 80);
    } else {
      stage.cover(COL.felt);
      for (let y = 0; y < H; y += 8) {
        const w = px((40 + y * 0.36) / 4) * 4;
        stage.box(stage.ox - w, y, w * 2, 8, COL.feltLit);
      }
      stage.box(-40, H - BASE, W + 80, 8, COL.wood);
      stage.box(-40, H - 14, W + 80, 60, COL.wood2);
    }
    for (const b of [...this.blocks].reverse()) this.block(b);
    if (this.titleAt) this.drawTitle();
    stage.drawDark();
    if (this.catAt) {
      const u = (stage.T - this.catAt) / 1.5, x = W + 80 - u * (W + 200), hop = Math.abs(Math.sin(u * Math.PI * 3));
      if (u < 1.05) g.drawImage(sprite('leap'), px(x) - 60, px(H - 82 - hop * 54), 115, 75);
    }
    stage.drawBits();
  }

  private block(b: Block): void {
    if (b.h < -85) return;
    const { stage } = this, { g, W, H } = stage, x = this.x(b), y = H - BASE - b.h, first = b.place === 1, w = this.colW, out = this.out.has(b.seat), sq = b.sq * (feel().shake ? 1 : 0.3);
    const fw = this.faceW * (1 + sq * 0.14), fh = this.faceW * (68 / 58) * (1 - sq * 0.2), h = Math.max(0, b.h);
    const [main, light, shade] = first ? [COL.gold, '#ffe1a0', COL.dk] : [COL.panelShade, COL.panelEdge, '#241a30'];
    g.save();
    g.beginPath();
    g.rect(-40, -40, W + 80, H + 18);
    g.clip();
    stage.box(x - w / 2, y, w, h, main);
    stage.box(x - w / 2, y, w, 8, light);
    stage.box(x + w / 2 - 8, y + 8, 8, h, shade);
    stage.text(String(b.place), x - 4, y + (first ? 34 : out ? 24 : 28), first ? 48 : 34, first ? COL.ink : COL.lilac);
    stage.box(x - fw / 2 - 4, y - fh - 4, fw + 8, fh + 4, first ? COL.lit : '#8a6aa6');
    g.drawImage(faceSprite(b.face, b.shocked), x - fw / 2, y - fh, fw, fh);
    if (out) {
      g.globalAlpha = 0.6;
      stage.box(x - fw / 2, y - fh, fw, fh, COL.panel);
      g.globalAlpha = 1;
    }
    g.restore();
    if (b.shown) {
      const z = 1 + Math.exp(-(stage.T - b.shown) * 10) * 0.8 * (feel().shake ? 1 : 0.4), t = signed(b.total);
      at(stage, x, y - fh - 20 - (first && this.crownAt ? 22 : 0), z, () =>
        stage.text(t, 0, 0, fit(stage, t, w, first ? 46 : 34), out ? COL.lilac : b.total < 0 ? COL.coral : COL.lit, { shadow: '#1f0812', depth: 3 }));
      const name = this.nameLines(b.label, w - 12), quiet = first ? COL.ink : out ? FADED : COL.lilac;
      name.forEach((line, i) => stage.text(line, x - 4, H - 37 - (name.length - 1 - i) * 16, fit(stage, line, w - 12, 22), first ? COL.ink : out ? FADED : COL.cream));
      if (out) stage.text(text.standings.away, x - 4, H - 38 - name.length * 16, 16, quiet);
    }
    if (first && this.crownAt) {
      const u = Math.min(1, (stage.T - this.crownAt) / 0.2), yy = y - fh - 14 - (1 - u * u) * 170;
      g.drawImage(sprite('crown'), x - 27, yy - 14, 54, 30);
    }
  }

  /** A long name takes two lines before it gets too small to read. */
  private nameLines(name: string, room: number): string[] {
    if (fit(this.stage, name, room, 22) >= 16) return [name];
    const space = name.indexOf(' ');
    if (space > 0) return [name.slice(0, space), name.slice(space + 1)];
    const half = Math.ceil(name.length / 2);
    return [name.slice(0, half), name.slice(half)];
  }

  private drawTitle(): void {
    const { stage, mine } = this, u = stage.T - this.titleAt, z = 1 + Math.exp(-u * 11) * 1.7 * (feel().shake ? 1 : 0.3), size = mine ? 46 : 38, room = stage.W - 24;
    const one = this.title.join(' '), lines = widthOf(stage, one, size, true) <= room ? [one] : this.title;
    stage.g.save();
    stage.g.globalAlpha = Math.min(1, u * 12);
    at(stage, stage.ox, 52 + Math.max(0, stage.H - 560) * 0.3, z, () =>
      lines.forEach((t, i) => stage.text(t, 0, (i - (lines.length - 1) / 2) * size, fit(stage, t, room, size, true), mine ? COL.lit : COL.cream, { big: true, shadow: '#1f0812', depth: 4 })));
    stage.g.restore();
  }
}
