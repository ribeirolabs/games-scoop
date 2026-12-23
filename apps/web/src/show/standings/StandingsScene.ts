import type { SeatIndex, SeatView } from '@scoop/protocol';
import { buzz, COL, feel, hiss, S, sprite, type Scene, type Stage } from '../../kit/index.ts';
import { signed, text } from '../../text/index.ts';
import { at, FADED, fit, widthOf } from './draw.ts';
import { allLevel, applyPass, crownMoves, leaders, passes, places, type Standing } from './order.ts';
import { isOut, nameOf, noteFor } from './words.ts';

/** Where the rows go once the details are up, in stage units. */
export interface Dock { x: number; y: number; w: number; h: number }

interface Row extends Standing {
  label: string;
  note: string;
  /** Away: drawn grey. */
  out: boolean;
  now: number;
  x: number; y: number; vx: number; vy: number;
  /** Size, its speed and where it is going. */
  s: number; vs: number; ts: number;
  waiting: boolean;
  /** When the round's points appeared. 0 before. */
  chip: number;
  hop: number;
  top: boolean;
}
interface Crown { on: Row; y: number; vy: number; up: boolean; gone: boolean }

const PLATE = 84;
/** Closer together than this and the plates turn into plain lines. */
const TIGHT = 92;

/** Points count up, players pass one place at a time, the crown moves last. From `standings` in design/feel/page.html. */
export class StandingsScene implements Scene {
  done = false;
  private stage!: Stage;
  private rows: Row[] = [];
  private crowns: Crown[] = [];
  private numbers: number[] = [];
  private dock: Dock | null = null;
  private w = 362;
  /** 0 is plates, 1 is lines. */
  private m = 0;
  private head = 1;

  constructor(
    private readonly start: readonly Standing[],
    private seats: readonly SeatView[],
    private readonly you: SeatIndex,
    private readonly title: string,
    /** Given the stage's width in its own units, to turn page sizes into stage sizes. */
    private readonly getDock: (unitsWide: number) => Dock | null,
    private readonly onDone: () => void,
  ) {}

  enter(stage: Stage): void {
    this.stage = stage;
    this.done = false;
    this.dock = null;
    this.m = 0;
    this.head = 1;
    this.rows = this.start.map((s) => ({
      ...s, label: nameOf(s, this.you), note: '', out: false, now: s.was, x: this.outside, y: 0, vx: 0, vy: 0, s: 1, vs: 0, ts: 1, waiting: true, chip: 0, hop: 0, top: false,
    }));
    this.rows.forEach((o, i) => { o.y = this.spot(i).y; });
    this.w = this.width();
    // Before anyone leads, there is nothing to number.
    this.numbers = allLevel(this.rows.map((o) => o.was)) ? [] : places(this.rows.map((o) => o.was));
    this.crowns = this.leading('was').map((on) => ({ on, y: -60, vy: 0, up: true, gone: false }));
    this.update(this.seats);
    void this.play();
  }

  layout(): void {
    if (this.done) this.dock = this.getDock(this.stage.W);
  }

  /** Someone got ready, dropped or came back. Never touches the points. */
  update(seats: readonly SeatView[]): void {
    this.seats = seats;
    for (const o of this.rows) {
      const s = seats.find((x) => x.seat === o.seat), note = s ? noteFor(s, this.done) : text.standings.away;
      if (note === text.standings.ready && o.note !== note && this.done) {
        o.vs += 1.4;
        if (o.seat !== this.you) S.knock();
      }
      o.note = note;
      o.out = !s || isOut(s);
    }
  }

  canHurry(): boolean { return !this.done; }

  private async play(): Promise<void> {
    const { stage, rows } = this, wait = (ms: number) => stage.wait(ms), last = rows.length - 1;
    await wait(180);
    for (let i = last; i >= 0; i--) { rows[i]!.waiting = false; S.deal(6 - i); await wait(85); }
    await wait(230);
    for (const c of this.crowns) c.up = false;
    await wait(260);
    // What the round gave, last place first.
    for (let i = last; i >= 0; i--) {
      const o = rows[i]!;
      if (o.add === null) continue;
      o.chip = stage.T;
      o.vs += 2.2;
      if (o.add > 0) S.tick(4 - i); else S.tie();
      buzz(8);
      await wait(230);
    }
    await wait(260);
    if (rows.some((o) => o.add)) {
      for (let k = 1; k <= 22; k++) {
        for (const o of rows) if (o.add) { o.now = Math.round(o.was + (o.add * k) / 22); o.hop = 0.5; }
        if (k % 2) S.tick((k / 2) | 0);
        await wait(26 + k * 1.6);
      }
      for (const o of rows) if (o.add) o.hop = 1;
      S.win(3);
      buzz(16);
    }
    for (const o of rows) o.now = o.total;
    await wait(330);
    let n = 0;
    for (const i of passes(rows.map((o) => o.total))) {
      const { up, down } = applyPass(rows, i);
      up.ts = 1.07;
      up.top = true;
      down.vx += (Math.random() < 0.5 ? -1 : 1) * 260 * feel().tilt;
      S.pass(n++ * 2);
      await wait(250);
      S.drop();
      up.vs += 1.5;
      stage.jolt(3);
      buzz(14);
      stage.spark(stage.ox, up.y + 40, 6, [COL.lit, COL.cream]);
      await wait(130);
      up.ts = 1;
      up.top = false;
    }
    this.numbers = places(rows.map((o) => o.total));
    await this.moveCrowns();
    await wait(500);
    this.done = true;
    this.update(this.seats);
    this.onDone();
  }

  private async moveCrowns(): Promise<void> {
    const { stage, rows } = this, row = (seat: SeatIndex) => rows.find((o) => o.seat === seat)!, on = (seat: SeatIndex) => this.crowns.find((c) => c.on.seat === seat)!;
    const { hop, drop, lift } = crownMoves(this.leading('was').map((o) => o.seat), this.leading('total').map((o) => o.seat));
    if (!hop.length && !drop.length && !lift.length) return;
    await stage.wait(150);
    for (const seat of lift) Object.assign(on(seat), { gone: true, vy: -420 });
    for (const [from, to] of hop) Object.assign(on(from), { on: row(to), vy: -420 });
    for (const seat of drop) this.crowns.push({ on: row(seat), y: -60, vy: 0, up: false, gone: false });
    hiss(1500, 0.2, 0.2, 4000);
    await stage.wait(330);
    const won = [...hop.map(([, to]) => to), ...drop];
    if (!won.length) return;
    const mine = won.includes(this.you);
    S.bonus(mine ? 8 : 1);
    stage.jolt(mine ? 7 : 3);
    for (const seat of won) {
      const o = row(seat);
      o.vs += 2.5;
      stage.spark(stage.ox - 110, o.y, seat === this.you ? 34 : 10, [COL.lit, COL.gold, COL.cream]);
    }
  }

  private leading(key: 'was' | 'total'): Row[] {
    const top = leaders(this.rows.map((o) => ({ seat: o.seat, points: o[key] })));
    return this.rows.filter((o) => top.includes(o.seat));
  }

  // ---------- where things go
  /** Off the right edge, however wide the screen is. */
  private get outside(): number { return this.stage.ox + Math.max(460, this.stage.ox + 220); }
  private pitch(): number {
    const { H } = this.stage, n = this.rows.length;
    return this.dock ? Math.min(112, this.dock.h / n) : Math.min(112, (H - 140) / 4);
  }
  private get lines(): boolean { return !!this.dock && this.pitch() < TIGHT; }
  private spot(i: number): { x: number; y: number } {
    const { stage, dock } = this, n = this.rows.length, pitch = this.pitch();
    if (dock) {
      // Lines start at the top of their space, plates sit in the middle of theirs.
      const p = this.lines ? Math.min(pitch, 44) : pitch;
      return { x: dock.x + dock.w / 2, y: dock.y + (this.lines ? 0 : (dock.h - p * n) / 2) + p * (i + 0.5) };
    }
    return { x: stage.ox, y: 118 + Math.max(0, stage.H - 560) * 0.3 + (i + (4 - n) / 2) * pitch };
  }
  private width(): number {
    return this.dock ? (this.lines ? this.dock.w : Math.min(this.dock.w - 8, 380)) : Math.min(this.stage.W - 28, 380);
  }

  step(dt: number): void {
    const f = feel(), k = f.k * 0.75, d = f.d, ease = Math.min(1, dt * 10);
    this.rows.forEach((o, i) => {
      const to = this.spot(i), tx = o.waiting ? this.outside : to.x;
      o.vx += ((tx - o.x) * k - o.vx * d) * dt;
      o.x += o.vx * dt;
      o.vy += ((to.y - o.y) * k - o.vy * d * 0.9) * dt;
      o.y += o.vy * dt;
      o.vs += ((o.ts - o.s) * 420 - o.vs * 18) * dt;
      o.s += o.vs * dt;
      o.hop *= Math.exp(-8 * dt);
    });
    this.w += (this.width() - this.w) * ease;
    this.m += ((this.lines ? 1 : 0) - this.m) * ease;
    this.head += ((this.done ? 0 : 1) - this.head) * ease;
    for (const c of this.crowns) {
      const y = c.up || c.gone ? -60 : c.on.y - 42 * (1 - this.m);
      c.vy += ((y - c.y) * 190 - c.vy * 17) * dt;
      c.y += c.vy * dt;
    }
    this.crowns = this.crowns.filter((c) => !c.gone || c.y > -50);
  }

  // ---------- drawing
  draw(): void {
    const { stage, rows, m } = this, { g } = stage;
    stage.cover(COL.night);
    if (this.head > 0.02) {
      g.globalAlpha = this.head;
      stage.text(this.title, stage.ox, 34 + Math.max(0, stage.H - 560) * 0.15, 28, COL.lilac);
      g.globalAlpha = 1;
    }
    const list = rows.map((o, i) => [o, i] as const).sort((a, b) => Number(a[0].top) - Number(b[0].top));
    for (const [o, i] of list) {
      g.save();
      g.translate(o.x, o.y);
      g.rotate(o.vx * 0.00006 * feel().tilt);
      if (m < 0.98) this.plate(o, i, 1 - m);
      if (m > 0.02) this.line(o, i, m);
      g.restore();
    }
    g.globalAlpha = 1;
    for (const c of this.crowns) {
      if (c.up) continue;
      const o = c.on, l = -this.w / 2, big = o.x + l + 77, small = o.x + l + 40 + this.lineName(o).w + 18;
      const x = big + (small - big) * m, w = 40 - 14 * m;
      g.drawImage(sprite('crown'), x - w / 2, c.y - 10 + 3 * m, w, w * 0.55);
    }
    stage.drawBits();
  }

  private plate(o: Row, i: number, alpha: number): void {
    const { stage } = this, { g } = stage, w = this.w, l = -w / 2, me = o.seat === this.you, up = (o.s - 1) * 90, edge = me ? COL.gold : COL.panelEdge;
    g.globalAlpha = 0.5 * alpha;
    stage.box(l + 4, -36 + Math.max(4, up * 2), w, 80, '#07040c');
    g.globalAlpha = alpha;
    g.save();
    g.scale(o.s, o.s);
    stage.box(l - 4, -38, w + 8, 76, edge);
    stage.box(l, -PLATE / 2, w, PLATE, edge);
    stage.box(l, -38, w, 76, me ? '#3a1f38' : COL.panel);
    if (this.numbers[i]) stage.text(String(this.numbers[i]), l + 24, 1, 34, me ? COL.lit : COL.lilac);
    stage.face(o.face, l + 48, -34, 2.4, me ? COL.gold : '#8a6aa6');
    if (o.out) {
      g.globalAlpha = 0.6 * alpha;
      stage.box(l + 48, -34, 24 * 2.4, 28 * 2.4, COL.panel);
      g.globalAlpha = alpha;
    }
    const left = l + 122, right = -l - 16, total = signed(o.now), size = fit(stage, total, 128, 48), room = right - left - widthOf(stage, signed(Math.abs(o.total) > Math.abs(o.was) ? o.total : o.was), size) - 10;
    const twoLines = o.chip || o.note;
    stage.text(o.label, left, twoLines ? -15 : 0, fit(stage, o.label, room, 28), o.out ? FADED : COL.cream, { align: 'left' });
    let x = left;
    if (o.chip && o.add !== null) {
      const z = 1 + Math.exp(-(stage.T - o.chip) * 11) * 1.1 * (feel().shake ? 1 : 0.4), t = o.status === 'sat-out' ? text.standings.satOut : signed(o.add), q = widthOf(stage, t, 22) + 16;
      at(stage, left, 16, z, () => {
        stage.box(0, -12, q, 24, o.add! > 0 ? COL.lit : o.add! < 0 ? COL.coral : COL.lilac);
        stage.text(t, 8, 0, 22, COL.ink, { align: 'left' });
      });
      x += q + 8;
    }
    if (o.note) stage.text(o.note, x, 16, fit(stage, o.note, left + room - x, 20), this.noteColour(o), { align: 'left' });
    at(stage, right, 2, 1 + o.hop * 0.22 * (feel().shake ? 1 : 0.4), () => stage.text(total, 0, 0, size, this.pointsColour(o), { align: 'right', shadow: '#0c0812', depth: 3 }));
    g.restore();
  }

  /** A line's name and note, sharing what the crown and the numbers leave. */
  private lineName(o: Row): { size: number; w: number; note: string } {
    const { stage } = this, wear = this.crowns.some((c) => c.on === o && !c.gone) ? 28 : 0;
    const room = this.w - 40 - (o.add === null ? 80 : 135) - wear - (o.note ? 10 : 0);
    const tight = widthOf(stage, o.label, 24) + widthOf(stage, o.note, 20) > room;
    const note = tight && o.note === text.standings.returning ? text.standings.returningShort : o.note;
    const size = fit(stage, o.label, room - widthOf(stage, note, 20), 24);
    return { size, note, w: widthOf(stage, o.label, size) };
  }
  private line(o: Row, i: number, alpha: number): void {
    const { stage } = this, w = this.w, l = -w / 2, h = Math.min(this.pitch(), 44) - 4, me = o.seat === this.you;
    stage.g.globalAlpha = alpha;
    if (me) stage.box(l, -h / 2, w, h, '#4b2c5e');
    if (this.numbers[i]) stage.text(String(this.numbers[i]), l + 16, 1, 24, me ? COL.lit : COL.lilac);
    const { size, w: nameW, note } = this.lineName(o), crowned = this.crowns.some((c) => c.on === o && !c.gone);
    stage.text(o.label, l + 40, 1, size, o.out ? FADED : COL.cream, { align: 'left' });
    if (note) stage.text(note, l + 40 + nameW + (crowned ? 38 : 10), 1, 20, this.noteColour(o), { align: 'left' });
    if (o.add !== null) stage.text(o.status === 'sat-out' ? '–' : signed(o.add), w / 2 - 88, 1, 20, COL.lilac, { align: 'right' });
    stage.text(signed(o.now), w / 2 - 10, 1, fit(stage, signed(o.now), 70, 30), this.pointsColour(o), { align: 'right' });
  }

  private pointsColour(o: Row): string { return o.out ? FADED : o.now < 0 ? COL.coral : COL.lit; }
  private noteColour(o: Row): string { return o.note === text.standings.ready ? COL.lit : COL.lilac; }
}
