import type { SeatView, SeatIndex, Showdown } from '@scoop/protocol';
import { ROW_INDEXES, ROW_SIZES, type RowIndex } from '@scoop/rules';
import { makingCards, sortHand, type Card } from 'poker-hands';
import { buzz, COL, drawCard, feel, hiss, newCard, px, S, sprite, stepCard, still, wake, type CardBody, type Scene, type Stage } from '../../kit/index.ts';
import { drawRoom, drawSlab, drawTable as drawPlaceTable } from '../../rooms/draw.ts';
import { room } from '../../rooms/rooms.ts';
import { handName, signed, text } from '../../text/index.ts';
import { makeScript, sum, type Step, type StepOf } from './script.ts';
import { foulReason, namesOf, say, wrongRow } from './words.ts';

export interface ShowdownSceneOptions {
  showdown: Showdown;
  seats: readonly SeatView[];
  you: SeatIndex;
  /** Plain text for screen readers. */
  say(words: string): void;
  /** Called once, after the last step. */
  onDone(): void;
}

interface ShowCard extends CardBody {
  /** -1 for yours, else the line of the player it belongs to. */
  who: number;
  row: RowIndex;
  /** Place in the row. */
  i: number;
  /** On the pile of rows already seen. */
  done: boolean;
  /** Seconds until it moves. */
  delay: number;
  /** Flies on a loose spring. */
  loose: boolean;
  /** Sent to another player. Gone once it gets there. */
  leaving: boolean;
}

/** Everyone but you, top to bottom, in turn order after you. */
interface Line {
  /** Place in the result. */
  at: number;
  name: string;
  face: SeatView['face'];
  satOut: boolean;
  shocked: boolean;
  /** When the stamp landed. */
  stamp: { t: number; word: string } | null;
  hop: number;
  v: number;
}

type Banner =
  | { kind: 'scoop'; t: number; all: boolean; seal: number | null; cat: number | null }
  | { kind: 'scooped'; t: number }
  | { kind: 'foul'; t: number; word: string; reason: string };

let heldBefore = false;

/** Plays the script on the table. The timings, jumps and sounds are the ones in design/feel/page.html. */
export class ShowdownScene implements Scene {
  private stage!: Stage;
  private readonly me: number;
  private readonly names: string[];
  /** Your match points before this round. */
  private readonly match: number | undefined;
  readonly steps: Step[];
  /** You were dealt in. If not, you only watch. */
  private readonly playing: boolean;
  /** Your cards can be shown. */
  private readonly hasMine: boolean;

  private lines: Line[] = [];
  private cards: ShowCard[] = [];
  private active: RowIndex | -1 = -1;
  private laidFoul = false;
  private banner: Banner | null = null;
  /** Your points so far this round. */
  score = 0;
  private scoreHop = 0;
  private note = 0;
  private fire = 0;
  private lamp = 0;
  private lampV = 0;
  private over = false;
  private wins = 0;

  constructor(private readonly o: ShowdownSceneOptions) {
    const { showdown } = o;
    this.me = showdown.seats.indexOf(o.you);
    this.names = namesOf(showdown, o.seats, this.me);
    this.playing = this.me >= 0 && showdown.result.players[this.me]!.status !== 'sat-out';
    // not dealt in means no points this round, so the seat's total has not moved
    this.match = this.me >= 0 ? showdown.before[this.me] : o.seats.find((s) => s.seat === o.you)?.total;
    this.hasMine = this.playing && !!showdown.rows[this.me];
    this.steps = makeScript(showdown.result, this.me, showdown.rows.map(Boolean));
  }

  // ---------- where things go
  private get n(): number { return this.lines.length; }
  /** Two at the table: everything is bigger. */
  private get duel(): boolean { return this.n === 1; }
  /** Your cards are not on the table, so theirs get the room. */
  private get wide(): boolean { return !this.hasMine && !this.duel; }
  /** Tall screens: the action moves down from the top edge a little. */
  private get dy(): number { return Math.min(90, Math.max(0, (this.stage.H - 620) * 0.3)); }
  private lineY(k: number): number {
    if (this.duel) return (this.hasMine ? 150 : 200) + this.dy;
    const gap = Math.min(160, Math.max(118, (this.stage.H - 206) / 3));
    return this.wide ? 156 + ((3 - this.n) * gap) / 3 + k * gap + this.dy / 2 : 124 + (3 - this.n) * 30 + k * 60 + this.dy;
  }
  private get meY(): number { return (this.duel ? 262 : 322) + this.dy; }
  private get bannerY(): number { return (this.duel ? 250 : 335) + this.dy; }
  /** Where a player's points pop up. */
  private popAt(k: number): [number, number] {
    const x = this.stage.ox;
    return this.duel ? [x + 150, this.lineY(0) + 55] : [x + 158, this.lineY(k) + (this.wide ? 50 : 0)];
  }
  private stampAt(k: number): [number, number] {
    return this.duel ? [this.stage.ox + 100, 92] : [this.stage.ox - 88, this.lineY(k) + (this.wide ? 50 : 0)];
  }
  /** On a narrow screen the hint sits under your cards. */
  private get hintBelow(): boolean { return this.stage.W < 560; }

  private spot(c: ShowCard): void {
    const { ox, H } = this.stage, u = c.i - (ROW_SIZES[c.row] - 1) / 2;
    c.tr = 0;
    if (c.who < 0) {
      const up = this.hintBelow ? 24 : 0;
      if (this.laidFoul) { c.tx = ox + u * 48; c.ty = 368 + c.row * 68 + this.dy; c.ts = 0.74; c.z = 60 + c.i; }
      else if (c.row === this.active) { c.tx = ox + u * 66; c.ty = this.meY; c.ts = 1.06; c.z = 30 + c.i; }
      else {
        const q = this.duel ? 0.66 : 0.5;
        c.tx = ox + u * 65 * q;
        c.ty = (this.duel ? H - 184 + c.row * 62 : H - 134 + c.row * 48) - up;
        c.ts = q;
        c.z = 5 + c.i;
      }
      return;
    }
    const y = this.lineY(c.who);
    if (c.row === this.active && c.id) {
      c.z = 20 + c.i;
      if (this.duel) { c.tx = ox + u * 60; c.ty = y; c.ts = 0.92; }
      else if (this.wide) { c.tx = ox + 26 + u * 52; c.ty = y; c.ts = 0.82; }
      else { c.tx = ox + 34 + u * 38; c.ty = y; c.ts = 0.58; }
    } else if (c.done) {
      // Two at the table: both piles keep clear of the Menu key in the corner.
      c.tx = ox + (this.duel ? 146 : 160) + (c.i % 3) * 2;
      c.ty = this.duel ? 75 + c.row : y + c.row * 3;
      c.ts = 0.42;
      c.tr = c.i * 0.12 - 0.2;
      c.z = 2;
    } else {
      c.tx = this.duel ? ox + 50 + c.row * 18 + c.i * 3 : ox - 116 + c.i * 2;
      c.ty = (this.duel ? 54 : y) + c.row * 2;
      c.ts = 0.42;
      c.z = 3 - c.row;
    }
  }
  private place(): void {
    for (const c of this.cards) if (!c.loose && !c.leaving) this.spot(c);
  }
  layout(): void {
    this.place();
  }

  // ---------- the scene
  enter(stage: Stage): void {
    this.stage = stage;
    const { showdown, seats } = this.o, count = showdown.seats.length;
    const order = this.me < 0 ? showdown.seats.map((_, i) => i) : showdown.seats.map((_, i) => (this.me + 1 + i) % count).filter((i) => i !== this.me);
    this.lines = order.map((at) => ({
      at, name: this.names[at]!, face: seats.find((s) => s.seat === showdown.seats[at])?.face ?? 'you',
      satOut: showdown.result.players[at]!.status === 'sat-out', shocked: false, stamp: null, hop: 0, v: 0,
    }));
    this.active = -1;
    this.laidFoul = this.over = false;
    this.banner = null;
    this.score = this.scoreHop = this.note = this.fire = this.lamp = this.lampV = this.wins = 0;

    this.cards = [];
    const add = (id: Card | null, x: number, y: number, who: number, row: RowIndex, i: number) => {
      const c: ShowCard = { ...newCard(id, x, y), who, row, i, done: false, delay: 0, loose: false, leaving: false };
      this.cards.push(c);
      return c;
    };
    for (const row of ROW_INDEXES) {
      // your cards start where you left them
      const mine = this.hasMine ? showdown.rows[this.me]![row] : [], sorted = mine.length ? sortHand(mine) : [];
      mine.forEach((id, i) => {
        const c = add(id, stage.ox + (i - (mine.length - 1) / 2) * 64, 148 + row * 93, -1, row, sorted.indexOf(id));
        c.f = c.tf = 1;
      });
      this.lines.forEach((line, k) => {
        if (line.satOut) return;
        const theirs = showdown.rows[line.at]?.[row], ids = theirs ? sortHand(theirs) : Array<null>(ROW_SIZES[row]).fill(null);
        ids.forEach((id, i) => {
          const c = add(id, stage.ox - 8 + k * 68, 42, k, row, i);
          this.spot(c);
          c.s = c.ts;
          if (this.duel) { c.x = c.tx; c.y = c.ty; }
        });
      });
    }
    void this.play();
  }

  canHurry(): boolean {
    return !this.over;
  }
  down(): void {
    wake();
    heldBefore = true;
  }

  // ---------- playing it
  private async play(): Promise<void> {
    const wait = (ms: number) => this.stage.wait(ms);
    S.deal(3);
    await wait(60);
    this.place();
    await wait(420);
    for (const step of this.steps) {
      const words = say(step, this.steps, this.o.showdown, this.me, this.names);
      if (words) this.o.say(words);
      switch (step.kind) {
        case 'your-foul': await this.yourFoul(step); break;
        case 'fouls': await this.fouls(step); break;
        case 'turn': await this.turn(step); break;
        case 'compare': await this.compare(step); break;
        case 'watch': await this.watch(step); break;
        case 'your-bonus': await this.yourBonus(step); break;
        case 'their-bonuses': await this.theirBonuses(step); break;
        case 'row-end': await this.rowEnd(step); break;
        case 'scooped': await this.scooped(step); break;
        case 'scoop': await this.scoop(step); break;
        case 'end': await this.end(); break;
      }
    }
    this.over = true;
    this.o.onDone();
  }

  private gain(change: number, hop = 1): void {
    this.score += change;
    this.scoreHop = hop;
  }
  private row(who: number, row = this.active): ShowCard[] {
    return this.cards.filter((c) => c.who === who && c.row === row && c.id).sort((a, b) => a.i - b.i);
  }
  private name(who: number): string {
    return handName(this.row(who).map((c) => c.id!));
  }
  /** The plate with a hand's name. Yours, and theirs where there is room. */
  private label(who: number, t = this.name(who), bonus?: string): void {
    const { stage } = this, key = `label${who}`;
    stage.pops = stage.pops.filter((p) => p.key !== key);
    const y = who < 0 ? this.meY + 60 : this.lineY(who) + (this.duel ? 55 : 50);
    stage.pops.push({ key, t, x: stage.ox + (who >= 0 && this.wide ? 26 : 0), y, life: 60, tag: true, ...(bonus ? { c: COL.ink, bg: bonus, s: who < 0 ? 26 : 24, pop: true } : { c: who < 0 ? COL.cream : COL.lilac, s: 22 }) });
  }
  private pop(k: number, t: string, c: string, s: number, life = 1.5): void {
    const [x, y] = this.popAt(k);
    this.stage.pops.push({ t, x, y, c, s, life, pop: true });
  }
  private points(k: number, v: number, life?: number): void {
    this.pop(k, v ? signed(v) : text.showdown.tie, v > 0 ? COL.lit : v < 0 ? COL.coral : COL.lilac, v ? (this.duel ? 58 : 42) : 30, life);
  }
  /** The cards that make the hand jump, one note each, always climbing. */
  private async jump(cards: ShowCard[], notes: boolean): Promise<void> {
    const makers = makingCards(cards.map((c) => c.id!));
    for (const [i, c] of cards.entries()) {
      if (!makers.includes(c.id!)) continue;
      c.vy -= feel().hop * 17;
      c.vs += feel().hop * 0.28;
      c.vr += (i % 2 ? 1 : -1) * feel().tilt * 3;
      if (notes) { S.tick(this.note++); this.stage.spark(c.tx, c.ty - 30, 3, [COL.lit, COL.cream]); buzz(8); } else S.tie();
      await this.stage.wait(notes ? 105 : 80);
    }
  }

  private async turn({ row, chance }: StepOf<'turn'>): Promise<void> {
    const { stage } = this;
    this.active = row;
    stage.pops = [];
    this.place();
    hiss(900, 0.12, 0.2, 2200);
    await stage.wait(330);
    if (chance) {
      stage.darkTo = 0.55;
      for (let b = 0; b < 2; b++) { S.beat(); buzz(18); for (const c of this.row(-1)) c.vs += 0.9; await stage.wait(430); }
    }
    const theirs = this.lines.map((_, k) => this.row(k));
    if (theirs.some((r) => r.length)) {
      for (let i = 0; i < ROW_SIZES[row]; i++) {
        for (const r of theirs) { const c = r[i]; if (c) { c.tf = 1; c.vs += 3; c.vy -= 60; } }
        S.flip();
        await stage.wait(chance ? 115 : 70);
      }
    }
    await stage.wait(140);
    stage.darkTo = 0;
    if (this.duel || this.wide) theirs.forEach((r, k) => { if (r.length) this.label(k); });
    if (this.hasMine) this.label(-1);
    await stage.wait(260);
  }

  private async compare({ change, who, row }: StepOf<'compare'>): Promise<void> {
    const { stage } = this, mine = this.row(-1), total = sum(change);
    const rivals = this.lines.map((line, k) => ({ line, k, v: change[line.at]! })).filter(({ line }) => who.includes(line.at));
    if (total >= 0) await this.jump(mine, true);
    else await this.jump(this.row(rivals.find((r) => r.v < 0)!.k), false);
    await stage.wait(120);
    for (const { line, k, v } of rivals) {
      this.points(k, v);
      if (v > 0) {
        this.wins++;
        line.v -= 160;
        for (const c of this.row(k)) { c.tgrey = 1; c.tr = (Math.random() - 0.5) * 0.3 * feel().tilt; c.vy += 90; }
      }
    }
    if (total > 0) {
      S.win(this.note);
      stage.jolt(3 + row * 1.5);
      stage.spark(this.popAt(0)[0], this.popAt(Math.floor((this.n - 1) / 2))[1], 10 * this.n, [COL.lit, COL.gold, COL.cream]);
      buzz(20);
    } else if (total < 0) {
      S.lose();
      for (const c of mine) { c.tgrey = 0.8; c.vy += 80; }
    } else S.tie();
    this.gain(total);
    this.fire = (this.wins / (3 * who.length)) * feel().fire;
  }

  private async watch({ nets, who }: StepOf<'watch'>): Promise<void> {
    const rivals = this.lines.map((line, k) => ({ line, k, v: nets[line.at]! })).filter(({ line }) => who.includes(line.at));
    const best = Math.max(...rivals.map((r) => r.v));
    if (best > 0) for (const r of rivals) if (r.v === best) await this.jump(this.row(r.k), true);
    await this.stage.wait(120);
    for (const { k, v } of rivals) {
      this.points(k, v);
      if (v < 0) for (const c of this.row(k)) { c.tgrey = 0.8; c.vy += 60; }
    }
    if (best > 0) S.win(this.note); else S.tie();
  }

  /** A strong hand pays from every player, even if the row was lost. */
  private async yourBonus({ amount, change }: StepOf<'your-bonus'>): Promise<void> {
    const { stage } = this, mine = this.row(-1), v = Math.min(1, amount / 20), f = feel();
    await stage.wait(420);
    this.label(-1, text.showdown.bonus(this.name(-1), signed(amount), change.filter(Boolean).length > 1), COL.lit);
    S.bonus(amount);
    buzz(amount >= 12 ? [20, 30, 50] : 25);
    stage.jolt(3 + v * 11);
    if (amount >= 12) stage.hold(f.stop * 0.8);
    mine.forEach((c, i) => {
      c.tgrey = 0;
      c.vy -= (90 + v * 260) * (f.hop / 18);
      c.vs += 3 + v * 3;
      c.vr += (i - (mine.length - 1) / 2) * f.tilt * (1.5 + v * 3);
    });
    stage.spark(stage.ox, this.meY, 14 + v * 50, [COL.lit, COL.gold, COL.cream], 1 + v * 0.6);
    this.gain(sum(change), 1 + v);
    await stage.wait(320 + v * 420);
  }

  private async theirBonuses({ amounts, change }: StepOf<'their-bonuses'>): Promise<void> {
    const { stage } = this, bg = this.playing ? COL.coral : COL.lit;
    await stage.wait(380);
    this.lines.forEach((line, k) => {
      const amount = amounts[line.at]!;
      if (!amount) return;
      line.v -= 200;
      for (const c of this.row(k)) { c.tgrey = 0; c.vy -= 80; c.vs += 2; }
      if (this.duel || this.wide) this.label(k, text.showdown.bonus(this.name(k), signed(amount), false), bg);
      else stage.pops.push({ t: signed(amount), x: stage.ox - 82, y: this.lineY(k), c: COL.ink, bg, s: 24, life: 60, tag: true, pop: true });
    });
    if (this.playing) { this.gain(sum(change)); S.lose(); } else S.bonus(Math.max(...amounts));
    await stage.wait(260);
  }

  private async rowEnd({ row }: StepOf<'row-end'>): Promise<void> {
    await this.stage.wait(780);
    for (const c of this.cards) {
      if (c.row !== row) continue;
      if (c.who >= 0) c.done = !!c.id;
      else if (!this.fouled) c.tgrey = 0;
    }
    if (row < 2) return;
    this.active = -1;
    this.stage.pops = [];
    this.place();
    await this.stage.wait(240);
  }

  private get fouled(): boolean {
    return this.playing && this.o.showdown.result.players[this.me]!.status !== 'played';
  }

  private async yourFoul({ late, change }: StepOf<'your-foul'>): Promise<void> {
    const { stage } = this, t = text.showdown;
    stage.darkTo = 0.5;
    this.laidFoul = true;
    this.place();
    if (late) S.up();
    await stage.wait(200);
    if (!late) S.foul();
    stage.jolt(12);
    buzz([60, 40, 60]);
    stage.hold(feel().stop);
    this.banner = { kind: 'foul', t: 0, word: late ? t.late : t.foul, reason: foulReason(this.o.showdown, this.me) };
    // the two rows that are the wrong way round stay bright
    const fine = wrongRow(this.o.showdown, this.me) === 0 ? 2 : 0;
    for (const c of this.cards) if (c.who < 0) { c.tgrey = c.row === fine ? 1 : 0; c.tr = (Math.random() - 0.5) * 0.3; c.vy += 160; }
    await stage.wait(500);
    this.gain(sum(change));
    await stage.wait(1500);
    this.banner = null;
    this.laidFoul = false;
    for (const c of this.cards) if (c.who < 0) c.tgrey = 0.7;
    stage.darkTo = 0;
    this.place();
    await stage.wait(320);
  }

  private async fouls({ who, change }: StepOf<'fouls'>): Promise<void> {
    const { stage } = this;
    for (const [k, line] of this.lines.entries()) {
      if (!who.includes(line.at)) continue;
      const late = this.o.showdown.result.players[line.at]!.status === 'out-of-time', v = change[line.at]!, [x, y] = this.stampAt(k);
      line.stamp = { t: stage.T, word: late ? text.showdown.late : text.showdown.foul };
      line.v -= 240;
      line.shocked = true;
      S.stamp();
      stage.jolt(6);
      buzz(20);
      stage.spark(x, y, 8, [COL.coral, COL.red]);
      for (const c of this.cards) if (c.who === k) { c.tgrey = 1; c.vy += 90; }
      await stage.wait(240);
      if (v) { this.points(k, v); this.gain(v); S.win(this.note); }
      await stage.wait(420);
    }
    await stage.wait(300);
    for (const line of this.lines) line.shocked = false;
  }

  /** The other side of it. */
  private async scooped({ who, change }: StepOf<'scooped'>): Promise<void> {
    const { stage } = this, winners = this.lines.map((line, k) => ({ line, k })).filter(({ line }) => who.includes(line.at));
    const alsoScoop = this.steps.some((s) => s.kind === 'scoop');
    stage.darkTo = 0.5;
    await stage.wait(260);
    S.sweep();
    if (!alsoScoop) {
      this.cards.filter((c) => c.who < 0).sort((a, b) => b.x - a.x).forEach((c, i) => {
        const { k } = winners[i % winners.length]!;
        c.leaving = true;
        c.delay = 0.001 + i * 0.014;
        c.z = 60 + i;
        c.vr += (Math.random() - 0.5) * 10 * feel().tilt;
        c.vy = 160;
        c.tx = this.duel ? stage.ox : stage.ox - 157;
        c.ty = this.duel ? -90 : this.lineY(k);
        c.ts = this.duel ? 0.7 : 0.05;
        c.tr = (Math.random() - 0.5) * 2;
      });
    }
    await stage.wait(520);
    this.banner = { kind: 'scooped', t: 0 };
    stage.darkTo = 0.4;
    await stage.wait(170);
    S.sink();
    buzz([30, 60, 80]);
    stage.jolt(6);
    for (const { line } of winners) line.v -= 320;
    await stage.wait(520);
    for (const { line } of winners) line.v -= 240;
    for (let i = sum(change); i < 0; i++) { this.gain(-1); S.tie(); await stage.wait(150); }
    stage.darkTo = 0.25;
    await stage.wait(500);
    if (alsoScoop) { this.banner = null; stage.darkTo = 0; await stage.wait(300); }
  }

  private async scoop({ who, all, change }: StepOf<'scoop'>): Promise<void> {
    const { stage } = this, f = feel(), losers = this.lines.map((_, k) => k).filter((k) => who.includes(this.lines[k]!.at));
    const theirs = this.cards.filter((c) => losers.includes(c.who));
    // everything they had is laid out once more...
    stage.darkTo = 0.5;
    theirs.forEach((c, i) => {
      const k = losers.indexOf(c.who), q = this.duel ? 0.8 : 0.42, u = c.i - (ROW_SIZES[c.row] - 1) / 2;
      Object.assign(c, { loose: true, done: false, tgrey: 0, z: 60 + i, tr: 0, ts: q });
      c.tx = stage.ox + (this.duel ? 0 : (k - (losers.length - 1) / 2) * 126) + u * 62 * q;
      c.ty = (this.duel ? 132 : 150) + this.dy + c.row * 90 * q;
      c.vs += 2;
    });
    hiss(1500, 0.15, 0.3, 3000);
    await stage.wait(420);
    S.beat();
    await stage.wait(240);
    S.sweep();
    // ...and comes to you
    theirs.sort((a, b) => a.x - b.x).forEach((c, i) => {
      c.delay = 0.001 + i * (this.duel ? 0.012 : 0.004);
      c.vx = 0;
      c.vy = -240 - Math.random() * 120;
      c.vr += (Math.random() - 0.5) * 12 * f.tilt;
      c.tx = stage.ox + (Math.random() - 0.5) * 120;
      c.ty = stage.H + 90;
      c.ts = 0.9;
      c.tr = (Math.random() - 0.5) * 2;
    });
    await stage.wait(430);
    const banner: Banner = { kind: 'scoop', t: 0, all, seal: null, cat: null };
    this.banner = banner;
    stage.darkTo = 0.35;
    await stage.wait(170); // the word is falling
    S.slam(all);
    buzz(all ? [40, 40, 90] : 45);
    stage.jolt(all ? 17 : 12);
    stage.hold(f.stop * (all ? 1.4 : 1));
    stage.flare(0.32);
    if (!still) this.lampV += 3 * f.shake;
    this.fire = f.fire * (all ? 1.4 : 1);
    stage.spark(stage.ox, this.bannerY, all ? 60 : 34, all ? [COL.red, COL.cream, COL.wood] : [COL.lit, COL.gold, COL.cream, COL.red], 1.6);
    for (const k of losers) { this.lines[k]!.shocked = true; this.lines[k]!.v -= 260; }
    for (const c of this.cards) if (c.who < 0) { c.vy -= 130 + Math.random() * 90; c.vr += (Math.random() - 0.5) * 5 * f.tilt; }
    await stage.wait(420);
    if (all) {
      banner.seal = stage.T;
      S.stamp();
      stage.jolt(8);
      buzz(30);
      await stage.wait(260);
      banner.cat = stage.T;
      S.cat();
      await stage.wait(300);
    }
    // the 3 extra points per player, counted out
    for (let i = 0; i < sum(change); i++) {
      this.gain(1);
      S.coin(i);
      stage.spark(stage.ox - 150, 40, 3, [COL.lit, COL.gold]);
      await stage.wait(all ? 75 : 130);
    }
    stage.darkTo = 0.2;
    await stage.wait(500);
  }

  /** Time to read the score. Without a banner, what each player gave or took is shown next to them. */
  private async end(): Promise<void> {
    const { stage } = this, { players, pairs } = this.o.showdown.result;
    if (!this.banner && (!this.playing || !this.duel)) {
      this.lines.forEach((line, k) => {
        const v = this.playing ? pairs[this.me]![line.at]?.total : line.satOut ? undefined : players[line.at]!.points;
        if (v === undefined) return;
        const y = this.lineY(k);
        stage.pops.push({ t: signed(v), x: stage.ox + 34, y, c: v > 0 ? COL.lit : v < 0 ? COL.coral : COL.lilac, s: 42, life: 60, pop: true });
      });
      S.settle();
      await stage.wait(900);
    }
    await stage.wait(900);
  }

  // ---------- moving
  step(dt: number): void {
    const { stage } = this;
    for (const c of this.cards) {
      if (c.delay > 0) { c.delay -= dt; continue; }
      stepCard(c, dt, c.loose && c.ty > stage.H ? { k: 46, d: 5 } : undefined);
    }
    this.cards = this.cards.filter((c) => !(c.leaving && c.delay <= 0 && Math.abs(c.x - c.tx) < 12 && Math.abs(c.y - c.ty) < 12));
    for (const line of this.lines) { line.v += (-line.hop * 420 - line.v * 15) * dt; line.hop += line.v * dt; }
    this.lampV += (-this.lamp * 26 - this.lampV * 1.1) * dt;
    this.lamp += this.lampV * dt;
    this.scoreHop *= Math.exp(-9 * dt);
    if (this.banner) this.banner.t += dt;
    if (this.fire > 0.05 && !still && Math.random() < this.fire * dt * 60) {
      stage.bits.push({ x: stage.ox - 176 + Math.random() * 60, y: 62, vx: (Math.random() - 0.5) * 20, vy: -70 - Math.random() * 60, c: [COL.lit, COL.gold, '#e06b35', COL.red][Math.floor(Math.random() * 4)]!, s: 4, l: 0.35 + Math.random() * 0.3, up: true });
    }
  }

  // ---------- drawing
  draw(): void {
    const { stage, banner } = this;
    this.drawTable();
    this.drawHead();
    if (banner?.kind !== 'scoop') this.drawLines();
    this.drawHint();
    const cards = [...this.cards].sort((a, b) => a.z - b.z);
    if (!banner && this.active >= 0) {
      const front = (c: ShowCard) => c.row === this.active && !c.done && !!c.id;
      for (const c of cards) if (!front(c)) drawCard(stage, c);
      this.drawStamps();
      stage.drawDark();
      for (const c of cards) if (front(c)) drawCard(stage, c);
    } else {
      for (const c of cards) if (c.z < 60) drawCard(stage, c);
      if (banner?.kind !== 'scoop') this.drawStamps();
      stage.drawDark();
    }
    if (banner) {
      this.drawHead();
      this.drawBanner(banner);
      this.drawWatchers(banner);
    }
    for (const c of cards) if (c.z >= 60) drawCard(stage, c);
    stage.drawPops();
    stage.drawBits();
  }

  private drawTable(): void {
    const { stage } = this, { g, W, H, ox } = stage;
    if (room().scenery) return this.drawPlace();
    stage.cover(COL.felt);
    g.save();
    g.translate(ox, -30);
    g.rotate(this.lamp * 0.12);
    for (let y = 0; y < H + 60; y += 8) { const r = px((50 + y * 0.34) / 4) * 4; stage.box(-r, y, r * 2, 8, COL.feltLit); }
    g.restore();
    if (this.duel) {
      stage.box(-40, -40, W + 80, 128, COL.night);
      stage.box(-40, 88, W + 80, 8, COL.wood);
      stage.box(-40, 96, W + 80, 4, COL.wood2);
    } else {
      stage.box(-40, -40, W + 80, 144, COL.night);
      stage.box(-40, 80, W + 80, 6, COL.wood);
    }
  }

  /** The same table as while arranging, seen from closer by. */
  private drawPlace(): void {
    const { stage } = this, { W, H, ox } = stage, y = this.duel ? 88 : 80, half = this.half;
    stage.cover(room().wall);
    if (half) {
      const table = { x: ox - half, y, w: half * 2, h: H - y + 8 };
      drawRoom(stage, { kind: 'wide', table, bar: H, open: true });
      drawPlaceTable(stage, table, 0, false, true);
    } else {
      drawRoom(stage, { kind: 'tall', hx: ox + (this.duel ? 116 : 66) }, y);
      drawSlab(stage, y);
    }
  }
  /** Half the width of a table that stands free in its room. 0 when it fills the screen. */
  private get half(): number {
    const { W } = this.stage;
    return room().scenery && W > 700 ? Math.max(292, Math.min(400, W * 0.335)) : 0;
  }

  private drawHead(): void {
    const { stage, playing } = this, { g } = stage, x = stage.ox - 178, hop = this.scoreHop;
    if (room().scenery) stage.box(x - 10, 6, 150, 72, COL.night);
    stage.drawBits(true);
    stage.text(text.common.you, x, 18, 20, COL.lilac, { align: 'left' });
    if (this.match !== undefined) stage.text(text.showdown.match(signed(this.match)), x + 38, 18, 20, COL.lilac, { align: 'left' });
    if (!playing) return stage.text(text.showdown.satOut, x, 50, 34, COL.cream, { align: 'left' });
    const k = 1 + hop * 0.35 * (feel().shake ? 1 : 0.4);
    g.save();
    g.translate(x, 52);
    g.scale(k, k);
    g.rotate(-hop * 0.05 * feel().tilt);
    stage.text(signed(this.score), 0, 0, 58, this.score < 0 ? COL.coral : COL.lit, { align: 'left', shadow: '#0c0812', depth: 4 });
    g.restore();
  }

  private plate(t: string, x: number, y: number, size: number, colour: string, align: 'left' | 'center' = 'center'): void {
    const { g } = this.stage;
    g.font = `${size}px 'Jersey 10'`;
    const w = g.measureText(t).width + 8, h = size - 2;
    this.stage.box(align === 'left' ? x : x - w / 2, y - h / 2, w, h, COL.night);
    this.stage.text(t, align === 'left' ? x + 4 : x, y, size, colour, { align });
  }

  private drawLines(): void {
    const { stage } = this, { g, ox } = stage;
    this.lines.forEach((line, k) => {
      const y = this.lineY(k);
      g.globalAlpha = line.satOut ? 0.45 : 1;
      if (this.duel) stage.face(line.face, ox - 28, 6 + line.hop * 0.16, 2.5, '#8a6aa6', line.shocked);
      else stage.face(line.face, ox - 178, y - 24 + line.hop * 0.14, 1.75, '#8a6aa6', line.shocked);
      g.globalAlpha = 1;
      if (this.duel) this.plate(line.name, ox + 2, 76, 18, COL.cream);
      else this.plate(line.name, ox - 181, y + 24, 16, COL.cream, 'left');
      if (line.satOut) this.plate(text.showdown.satOut, ...(this.duel ? ([ox + 80, 46] as const) : ([ox - 92, y - 4] as const)), 20, COL.lilac);
    });
  }

  private drawStamps(): void {
    this.lines.forEach((line, k) => {
      if (!line.stamp) return;
      this.stampBox(line.stamp.word, ...this.stampAt(k), this.stage.T - line.stamp.t, 26);
    });
  }
  /** FOUL, stamped on at an angle. */
  private stampBox(word: string, x: number, y: number, t: number, size: number): void {
    const { stage } = this, { g } = stage, k = Math.min(1, t / 0.14), from = still ? 1.15 : 2.4, s = from - (from - 1) * k, edge = size > 40 ? 7 : 4;
    g.save();
    g.globalAlpha = Math.min(1, k * 2);
    g.translate(x, y);
    g.rotate(-0.08);
    g.scale(s, s);
    g.font = `${size}px 'Jersey 10'`;
    const w = size > 40 ? 224 : g.measureText(word).width + 20, h = size > 40 ? 88 : size + 8;
    stage.box(-w / 2, -h / 2, w, h, COL.coral);
    stage.box(-w / 2 + edge, -h / 2 + edge, w - edge * 2, h - edge * 2, '#3a1220');
    stage.text(word, 0, size > 40 ? 2 : 1, size, COL.coral);
    g.restore();
  }

  private drawHint(): void {
    const { stage } = this;
    if (heldBefore || this.over || this.banner) return;
    if (this.hintBelow) stage.text(text.showdown.hold, stage.ox, stage.H - 18, 20, COL.lilac);
    else stage.text(text.showdown.hold, this.half ? stage.ox + this.half - 40 : stage.W - 18, stage.H - 20, 20, COL.lilac, { align: 'right' });
  }

  /** The others' faces over a banner. */
  private drawWatchers(banner: Banner): void {
    const { stage } = this;
    if (this.duel) return stage.face(this.lines[0]!.face, stage.ox - 34, 10 + this.lines[0]!.hop * 0.16, 3, COL.coral, this.lines[0]!.shocked);
    if (banner.kind !== 'scoop') return;
    this.lines.forEach((line, k) => {
      stage.g.globalAlpha = line.satOut ? 0.45 : 1;
      stage.face(line.face, stage.ox - 30 + (k - (this.n - 1) / 2) * 88, 114 + this.dy + line.hop * 0.16, 2.6, room().rim, line.shocked);
      stage.g.globalAlpha = 1;
    });
  }

  private drawBanner(b: Banner): void {
    const { stage } = this, { g, ox, W, T } = stage;
    if (b.kind === 'foul') {
      this.stampBox(b.word, ox, 236 + this.dy, b.t, b.word === text.showdown.foul ? 84 : 58);
      if (b.t > 0.14) { g.globalAlpha = Math.min(1, (b.t - 0.14) * 6); this.plate(b.reason, ox, 306 + this.dy, 26, COL.cream); g.globalAlpha = 1; }
      return;
    }
    const y = this.bannerY, all = b.kind === 'scoop' && b.all, bad = b.kind === 'scooped';
    const h = px((all ? 118 : 78) * Math.min(1, b.t / 0.12)), w = W + 80;
    stage.box(-40, y - h - 8, w, h * 2 + 16, all ? '#ffe1a0' : bad ? COL.panelEdge : room().rim);
    stage.box(-40, y + h + 8, w, 5, all ? COL.dk : bad ? COL.panelShade : room().rimLow);
    stage.box(-40, y - h, w, h * 2, all ? COL.gold : bad ? '#1a1024' : room().tone.band);
    if (b.kind === 'scooped') { // it lands, then sags
      const u = Math.min(1, b.t / 0.2), sag = Math.min(1, Math.max(0, b.t - 0.75) / 0.5), e = sag * sag * (3 - 2 * sag);
      g.save();
      g.globalAlpha = u;
      g.translate(ox, y - 6 - (1 - u) * (still ? 10 : 60) + e * 7);
      g.rotate(e * 0.045);
      stage.text(text.showdown.scooped, 0, 0, 108, COL.coral, { big: true, shadow: '#0c0812', depth: 5 });
      g.restore();
      return;
    }
    if (b.t >= 0.04) {
      const f = feel(), q = b.t - 0.17, fall = Math.min(1, Math.max(0, (b.t - 0.04) / 0.13)), drop = still ? 0.2 : 2.2;
      const wobble = q > 0 && !still ? Math.exp(-q * (f.d * 0.42)) * Math.cos(q * 26) * 0.16 * (f.shake ? f.tilt : 0.3) : 0;
      const s = q < 0 ? 1 + drop - drop * fall * fall : 1 - wobble;
      g.save();
      g.globalAlpha = Math.min(1, fall * 1.6);
      g.translate(ox, y - (b.all ? 42 : 4));
      g.rotate(q < 0 ? (1 - fall) * -0.12 : -wobble * 0.25);
      g.scale(s, s * (1 + wobble * 0.8));
      stage.text(text.showdown.scoop, 0, 0, 148, b.all ? COL.ink : COL.lit, { big: true, shadow: b.all ? '#c98a1e' : '#1f0812', depth: 6 });
      g.restore();
    }
    if (b.seal !== null) {
      const u = Math.min(1, (T - b.seal) / 0.09), z = still ? 1 : 2.6 - 1.6 * u;
      g.save();
      g.globalAlpha = Math.min(1, u * 2);
      g.translate(ox - 138, y + 68);
      g.rotate(-0.06);
      g.scale(z, z);
      g.drawImage(sprite('seal'), -24, -45, 48, 90);
      g.restore();
    }
    if (b.cat !== null) {
      const u = still ? 1 : Math.min(1, (T - b.cat) / 0.55), e = 1 - (1 - u) ** 2;
      g.drawImage(sprite('leap'), px(ox + 330 - 256 * e) - 60, px(y + 74 - Math.sin(u * Math.PI) * 74) - 40, 138, 90);
    }
  }
}
