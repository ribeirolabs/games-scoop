import { suitOf, valueOf, type Card } from 'poker-hands';
import { ROW_INDEXES, rowOfSpot, SPOT_COUNT, type Spots } from '@scoop/rules';
import type { ArrangeProps } from '../contracts.ts';
import { buzz, CH, COL, CW, drawCard, feel, hiss, newCard, px, S, stepCard, still, wake, type CardBody, type Scene, type Stage } from '../kit/index.ts';
import { text } from '../text/index.ts';
import { arrange, cardAt, clearBoards, fillRest, isComplete, nextFree, place, sortHand, spotOf, toHand, type Arrangement, type Sort, type Spot } from './arrangement.ts';
import { drawLamp, drawShelf } from './corner.ts';
import { BITMAPS, eachRun } from '../art/bitmaps.ts';
import { byTaps, handXY, inside, layoutTable, spotXY, wordSize, zoneAt, type Bar, type Layout, type Rect } from './layout.ts';
import { drawOval, makeOval, type Oval } from './oval.ts';
import { blend, clockText, drawPanel, frame, panelShape, type Seat } from './panel.ts';

export type TableProps = Omit<ArrangeProps, 'heading' | 'run' | 'onPointsGuide'> & { /** Dev only. */ trial?: Bar | undefined; fillName?: string | undefined };
/** `over`: the clock ran out. Nothing moves until the server says what happens. */
export type TablePhase = 'deal' | 'play' | 'wait' | 'over';
/** What React needs to draw the buttons and the spoken layer. A new object on every change. */
export interface TableView {
  phase: TablePhase;
  cards: Arrangement;
  complete: boolean;
  dragging: boolean;
  /** "Fill the rest" is still laying cards down. Set hand waits, so a double tap cannot set by accident. */
  filling: boolean;
  /** "Reset the table?" is on screen. */
  asking: boolean;
  /** Picked up with the keyboard. */
  picked: Card | null;
  sort: Sort | null;
  /** The board in use. On a phone, the one on screen. */
  board: number;
  /** In stage units. `scale` turns them into screen pixels. null until the stage is ready. */
  layout: Layout | null;
  scale: number;
  hot: boolean;
  /** The last thing to read aloud. `n` tells two equal ones apart. */
  said: { text: string; n: number };
}
interface Drag { body: CardBody; card: Card; pointer: number; gx: number; gy: number; sx: number; sy: number; moved: boolean; home: number }

/** How long to trust a press before the server agrees, ms. */
const DOUBT = 4000;
/** Two taps are one double tap when the second ends this soon after the first, ms, and this near, in screen pixels. */
const TWICE = 320;
const NEAR = { hand: 24, table: 40 };
const mouse = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
const say = text.arrange.aloud;
export const cardName = (card: Card) => say.card(text.cards.rank[valueOf(card)] ?? String(valueOf(card)), say.suits[suitOf(card)]);
export const spotName = (spot: number) => {
  const row = rowOfSpot(spot);
  return `${text.cards.rows[row]} ${row === 0 ? spot + 1 : ((spot - 3) % 5) + 1}`;
};

/** Survives leaving the screen and coming back in the same round. */
let latest: { dealId: string; cards: Arrangement; sort: Sort | null } | null = null;

export class TableScene implements Scene {
  private stage: Stage | null = null;
  private cards: Arrangement;
  private readonly bodies = new Map<Card, CardBody>();
  private readonly dealId: string;
  private begun: boolean;
  private dealing = false;
  private isSet: boolean;
  private doubtAt = 0;
  private over = false;
  private drag: Drag | null = null;
  private hover: Spot | null = null;
  private gap = -1;
  /** Already placed, but still on their way from the hand. null when nothing is being filled. */
  private late: Set<Card> | null = null;
  private picked: Card | null = null;
  private sort: Sort | null = null;
  private board = 0;
  private at: Layout | null = null;
  private table = { y: 0, h: 0 };
  private oval: Oval | null = null;
  private seats: Seat[] = [];
  private left: number;
  private beat = 0;
  private asking = false;
  /** Where a finger went down on nothing. */
  private start: { pointer: number; x: number; y: number } | null = null;
  private tapped: { at: number; x: number; y: number; zone: 'hand' | 'table'; before: Arrangement } | null = null;
  /** After a double tap, a third tap in the same burst means nothing. */
  private deafUntil = 0;
  /** A finger went down on this button. It works on the way up, if the finger is still there. */
  private pressing: { button: 'reset' | 'fill'; pointer: number; on: boolean } | null = null;
  private clockHop = 0;
  private said = { text: '', n: 0 };
  private view: TableView;
  private readonly listeners = new Set<() => void>();

  constructor(private props: TableProps) {
    this.dealId = props.dealId;
    const back = latest?.dealId === props.dealId ? latest : null;
    this.cards = back?.cards ?? arrange(props.dealt, props.boards);
    this.sort = back?.sort ?? null;
    this.isSet = props.isSet;
    this.left = this.timeLeft();
    this.over = this.left <= 0;
    // Coming back in the middle of a round, even after a reload: no second deal.
    this.begun = !!back || this.isSet || this.cards.boards.flat().some(Boolean) || props.clock - this.left > 6;
    this.dealing = !this.begun && !this.over;
    this.view = this.look();
  }

  // ---------- what React sees
  subscribe = (tell: () => void): (() => void) => {
    this.listeners.add(tell);
    return () => this.listeners.delete(tell);
  };
  snapshot = (): TableView => this.view;
  private look(): TableView {
    return {
      phase: this.phase, cards: this.cards, complete: isComplete(this.cards), dragging: !!this.drag, filling: !!this.late, asking: this.asking, picked: this.picked, sort: this.sort, board: this.board,
      layout: this.at, scale: this.stage && this.at ? this.pixels() : 1, hot: this.left <= 10, said: this.said,
    };
  }
  private tell(): void {
    this.view = this.look();
    for (const f of this.listeners) f();
  }
  private speak(t: string): void {
    this.said = { text: t, n: this.said.n + 1 };
  }
  private get phase(): TablePhase {
    return this.over ? 'over' : this.isSet ? 'wait' : this.dealing ? 'deal' : 'play';
  }
  seconds = (): number => this.left;
  private timeLeft = (): number => Math.max(0, (this.props.deadline - Date.now()) / 1000);
  private pixels(): number {
    return this.stage!.canvas.getBoundingClientRect().width / this.stage!.W;
  }

  /** New props from outside, for the same deal. */
  sync(props: TableProps): void {
    const was = this.props;
    if (props === was) return;
    this.props = props;
    let changed = props.trial !== was.trial;
    if (props.deadline !== was.deadline) {
      this.left = this.timeLeft();
      if (this.over && this.left > 0) { this.over = false; changed = true; }
    }
    if (props.isSet !== was.isSet) {
      this.doubtAt = 0;
      changed ||= this.isSet !== props.isSet;
      this.become(props.isSet);
    }
    if (props.others !== was.others) {
      for (const o of props.others) {
        const old = was.others.find((q) => q.seat === o.seat), seat = this.seats.find((q) => q.view.seat === o.seat);
        if (!old || !seat) continue;
        if (o.away) {
          if (!old.away) this.speak(say.isAway(o.name));
        } else if (o.set && !old.set) {
          seat.setAt = this.stage!.T;
          seat.v -= 190;
          S.knock();
          this.speak(say.hasSet(o.name));
        } else if (old.connected && !o.connected) this.speak(text.arrange.lostSignal(o.name));
      }
      if (props.others.length !== was.others.length || props.others.some((o, i) => o.seat !== was.others[i]!.seat)) this.seats = [];
      this.seats.forEach((s, i) => { s.view = props.others[i]!; });
      changed = true;
    }
    if (!changed) return;
    if (this.stage) this.layout();
    else this.tell();
  }
  private become(set: boolean): void {
    this.isSet = set;
    if (!set) return;
    this.asking = false;
    this.hurryFill();
    this.letGo();
    if (this.dealing) this.endDeal();
  }

  // ---------- the scene
  enter(stage: Stage): void {
    this.stage = stage;
    if (this.begun) this.endDeal();
    this.layout();
    if (this.begun) for (const c of this.bodies.values()) { c.x = c.tx; c.y = c.ty; c.r = c.tr; c.s = c.ts; c.f = c.tf = 1; }
    else if (this.dealing) void this.deal();
  }
  leave(): void {
    this.late = null;
    this.letGo();
    this.stage = null;
  }
  layout(): void {
    const stage = this.stage;
    if (!stage) return;
    const { props } = this, boards = props.boards.length === 2 ? 2 : 1, first = !this.at || !this.seats.length;
    const was = this.at, scale = this.pixels();
    const at = (this.at = layoutTable({ W: stage.W, H: stage.H, scale, boards, others: props.others.length, waiting: this.isSet, trial: props.trial }));
    const target = at.tables[0]!, resized = first || !was || was.kind !== at.kind || was.bar.y !== at.bar.y || was.tables[0]!.w !== target.w;
    if (this.seats.length !== props.others.length) this.seats = props.others.map((view, i) => ({ view, shape: panelShape(at.panels[i]!), hop: 0, v: 0, setAt: -9 }));
    if (resized || still) {
      this.table = { y: target.y, h: target.h };
      this.seats.forEach((s, i) => { s.shape = panelShape(at.panels[i]!); });
    }
    if (!at.oval) this.oval = null;
    else if (resized || !this.oval) this.oval = makeOval(target);
    for (const card of props.dealt) if (!this.bodies.has(card)) this.bodies.set(card, newCard(card, stage.ox, -80));
    this.settle();
    this.tell();
  }
  /** Gives every card the place it wants to be. */
  private settle(): void {
    const at = this.at, stage = this.stage;
    if (!at || !stage || this.over) return;
    const { drag, cards } = this, rest = drag ? cards.hand.filter((c) => c !== drag.card) : cards.hand;
    // The hand opens a gap where the dragged card would land.
    this.gap = !drag ? -1 : !drag.moved ? drag.home : this.hover ? -1 : this.handAt(drag.body, rest.length + 1);
    const count = rest.length + (this.gap >= 0 ? 1 : 0);
    if (!this.dealing) rest.forEach((card, i) => {
      const j = this.gap >= 0 && i >= this.gap ? i + 1 : i, [x, y, r] = handXY(at, j, count);
      Object.assign(this.bodies.get(card)!, { tx: x, ty: y, tr: r, ts: at.handScale, z: 10 + j });
    });
    cards.boards.forEach((spots, board) => spots.forEach((card, spot) => {
      if (!card || card === drag?.card || this.late?.has(card)) return;
      const [x, y] = spotXY(at, board, spot);
      Object.assign(this.bodies.get(card)!, { tx: x + this.aside(board), ty: y, tr: 0, ts: at.boardScale * (this.isSet ? 0.93 : 1), z: 5 });
    }));
    for (const [card, c] of this.bodies) {
      c.held = card === drag?.card || card === this.picked;
      if (card === this.picked) { c.ts *= 1.1; c.ty -= 12; c.z = 98; }
    }
  }
  /** On a phone the other board waits next to the screen. */
  private aside(board: number): number {
    return this.at?.tabs ? (board - this.board) * (this.stage!.W + 20) : 0;
  }
  private handAt(c: CardBody, count: number): number {
    let best = 0, near = Infinity;
    for (let i = 0; i < count; i++) {
      const [x, y] = handXY(this.at!, i, count), d = Math.hypot(x - c.tx, y - c.ty);
      if (d < near) { near = d; best = i; }
    }
    return best;
  }

  private async deal(): Promise<void> {
    const stage = this.stage!, hand = this.cards.hand.map((c) => this.bodies.get(c)!), n = hand.length, quick = n > 13 ? 0.6 : 1, turn = feel().tilt;
    this.begun = true;
    latest = { dealId: this.dealId, cards: this.cards, sort: null };
    for (const c of hand) { c.ts = this.at!.handScale; c.s = c.ts * 0.9; }
    await stage.wait(150);
    for (let i = 0; i < n; i++) {
      const [x, y, r] = handXY(this.at!, i, n);
      Object.assign(hand[i]!, { tx: x, ty: y, tr: r, z: 10 + i });
      hand[i]!.vr = (Math.random() - 0.5) * 9 * turn;
      S.deal(i * quick);
      await stage.wait(48 * quick);
    }
    await stage.wait(260);
    // They may have been resized under way.
    for (let i = 0; i < n; i++) {
      const c = hand[i]!, [x, y, r] = handXY(this.at!, i, n);
      Object.assign(c, { tx: x, ty: y, tr: r, tf: 1 });
      c.vs += 3;
      c.vy -= 70;
      S.reveal(Math.floor(i * quick));
      if (i % 3 === 0) buzz(5);
      await stage.wait(44 * quick);
    }
    await stage.wait(90);
    S.settle();
    for (const c of hand) c.vs -= 1.2;
    await stage.wait(80);
    if (!this.dealing) return;
    this.endDeal();
    this.settle();
    this.tell();
  }
  private endDeal(): void {
    this.dealing = false;
    this.begun = true;
    for (const c of this.bodies.values()) c.tf = 1;
  }

  // ---------- changes. Every one goes through here.
  private change(next: Arrangement, keepSort = true): void {
    const was = this.cards;
    this.tapped = null;
    this.asking = false;
    if (!keepSort) this.sort = null;
    else if (this.sort && next.hand !== was.hand) next = sortHand(next, this.sort);
    this.cards = next;
    latest = { dealId: this.dealId, cards: next, sort: this.sort };
    if (next.boards !== was.boards) this.props.onArrange(this.spots());
  }
  private spots = (): Spots[] => this.cards.boards.map((b) => [...b]);
  private done(): void {
    this.settle();
    this.tell();
  }

  /** The card lands: a thump, a spark, a buzz. */
  private land(card: Card, squash = 2.5): void {
    this.bodies.get(card)!.vs -= squash;
    S.drop();
    buzz(10);
    const to = spotOf(this.cards, card), stage = this.stage, at = this.at;
    if (!to || !stage || !at) return;
    const [x, y] = spotXY(at, to.board, to.spot);
    void stage.wait(90).then(() => stage.spark(x + this.aside(to.board), y + 36 * at.boardScale, 5, ['#8a3654', COL.felt2]));
  }
  private put(card: Card, to: Spot): void {
    const other = cardAt(this.cards, to);
    this.change(place(this.cards, card, to));
    this.board = to.board;
    if (other && other !== card) {
      const c = this.bodies.get(other)!;
      c.vs += 2;
      c.vr += 4 * feel().tilt;
      this.speak(say.swapped(cardName(card), spotName(to.spot), cardName(other)));
    } else this.speak(say.nowAt(cardName(card), spotName(to.spot)));
  }
  /** Up to the next free spot, or back to the hand. */
  private send(card: Card): void {
    const from = spotOf(this.cards, card);
    if (from) {
      this.board = from.board;
      this.change(toHand(this.cards, card));
      this.speak(say.toHand(cardName(card)));
      return;
    }
    const to = nextFree(this.cards, this.board, [0, 1]);
    if (to) this.put(card, to);
    else {
      this.bodies.get(card)!.vr += 6 * feel().tilt;
      this.speak(say.noRoom);
    }
  }

  // ---------- buttons and keys
  private get free(): boolean {
    return this.phase === 'play' && !this.drag;
  }
  setHand = (): void => {
    wake();
    if (!this.free || this.late || !isComplete(this.cards)) return;
    this.picked = null;
    this.isSet = true;
    this.doubtAt = Date.now() + DOUBT;
    S.drop();
    buzz(12);
    for (const c of this.bodies.values()) c.vs -= 2.5;
    this.speak(text.arrange.isSet);
    this.layout();
    this.props.onSet(this.spots());
  };
  editHand = (): void => {
    wake();
    if (this.phase !== 'wait' || !this.props.onEdit) return;
    this.isSet = false;
    this.doubtAt = Date.now() + DOUBT;
    S.pick();
    for (const c of this.bodies.values()) c.vs += 2;
    this.layout();
    this.props.onEdit();
  };
  sortBy = (by: Sort): void => {
    wake();
    if (!this.free) return;
    this.picked = null;
    this.sort = by;
    this.change(sortHand(this.cards, by));
    this.cards.hand.forEach((card, i) => { this.bodies.get(card)!.vy -= 60 + i * 6; });
    hiss(1800, 0.12, 0.22, 3200);
    this.speak(say.sorted[by]);
    this.done();
  };
  /** Everything left in the hand goes down, like quick taps in a row. The cards are placed at once; only the flight takes time. */
  fill = (): void => {
    wake();
    const cards = this.cards.hand, stage = this.stage;
    if (!this.free || this.late || !cards.length || !stage) return;
    this.picked = null;
    this.settle();
    this.change(fillRest(this.cards, this.board));
    this.speak(say.filled(cards.length));
    const late = (this.late = new Set(cards));
    this.tell();
    void this.layDown(stage, cards, late);
  };
  private async layDown(stage: Stage, cards: readonly Card[], late: Set<Card>): Promise<void> {
    const together = !feel().shake, gap = cards.length > 13 ? 32 : 52; // less motion: one move, one sound
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i]!, c = this.bodies.get(card)!, to = spotOf(this.cards, card);
      if (this.late !== late) return;
      late.delete(card);
      if (to && to.board !== this.board) { this.board = to.board; this.tell(); } // a phone turns to the hand being filled
      c.vs += 2;
      if (together) continue;
      this.settle();
      S.deal(i % 13);
      if (i % 3 === 0) buzz(5);
      await stage.wait(gap);
    }
    this.settle();
    await stage.wait(120);
    if (this.late !== late) return;
    S.drop();
    buzz(10);
    for (const card of cards) this.bodies.get(card)!.vs -= 1.2;
    await stage.wait(300);
    if (this.late !== late) return;
    this.late = null;
    this.done();
  }
  /** Something else is happening: the cards still in the air go straight to their spots. */
  private hurryFill(): void {
    if (!this.late) return;
    this.late = null;
    this.settle();
  }
  clear = (): void => {
    wake();
    if (!this.free || !this.cards.boards.flat().some(Boolean)) return;
    this.hurryFill();
    this.picked = null;
    this.change(clearBoards(this.cards));
    hiss(1500, 0.16, 0.3, 700);
    this.speak(say.cleared);
    this.done();
  };
  show = (board: number): void => {
    wake();
    if (board === this.board || !(board in this.cards.boards)) return;
    this.hurryFill();
    this.board = board;
    S.over();
    this.done();
  };
  /** Enter on a card or a spot. Twice on the same card sends it on its way. */
  press = (target: Spot | { hand: number }): void => {
    wake();
    if (!this.free) return;
    this.hurryFill();
    const card = 'hand' in target ? this.cards.hand[target.hand] : cardAt(this.cards, target), { picked } = this;
    if (!picked) {
      if (!card) return;
      this.picked = card;
      this.bodies.get(card)!.vs += 3;
      S.pick();
      buzz(6);
      this.speak(say.picked(cardName(card)));
    } else {
      this.picked = null;
      if (picked === card) this.send(picked);
      else if ('hand' in target) {
        this.change(toHand(this.cards, picked, target.hand), false);
        this.speak(say.toHand(cardName(picked)));
      } else this.put(picked, target);
      this.land(picked);
    }
    this.done();
  };
  /**
   * The buttons on the felt are drawn and touched here: cards pass over them, and a card always gets its own tap. A real
   * button would not do, because browsers move a tap to the nearest one, and the edge of a card is very near.
   * React lays unseen ones on top for the keyboard and for screen readers.
   */
  private buttonAt(x: number, y: number): 'reset' | 'fill' | null {
    const { reset, fill } = this.at!;
    return reset && inside(reset, x, y) ? 'reset' : fill && inside(fill, x, y) ? 'fill' : null;
  }
  /** The table is only emptied after a yes. */
  askReset = (): void => {
    wake();
    if (!this.free || !this.canReset()) return;
    this.hurryFill();
    this.asking = true;
    S.over();
    this.speak(this.cards.boards.length > 1 ? text.arrange.askResetBoth : text.arrange.askReset);
    this.done();
  };
  answer = (yes: boolean): void => {
    if (!this.asking || Date.now() < this.deafUntil) return;
    this.asking = false;
    if (yes) this.clear();
    else this.done();
  };
  canReset = (): boolean => this.phase === 'play' && this.cards.boards.flat().some(Boolean);
  canFill = (): boolean => this.phase === 'play' && this.cards.hand.length > 0;
  putDown = (): void => {
    if (!this.picked) return;
    this.speak(say.putDown(cardName(this.picked)));
    this.picked = null;
    S.drop();
    this.done();
  };

  // ---------- fingers
  down(x: number, y: number, e: PointerEvent): boolean {
    wake();
    this.start = null;
    if (this.phase !== 'play' || e.button > 0 || (this.drag && !e.isPrimary) || Date.now() < this.deafUntil) return false;
    if (this.asking) { this.answer(false); return false; } // a tap beside the question is a no
    this.hurryFill();
    if (this.drag) this.letGo(); // its "up" never came
    let hit: [Card, CardBody] | null = null;
    for (const [card, c] of this.bodies) {
      if (Math.abs(c.x - x) < (CW / 2) * c.ts + 3 && Math.abs(c.y - y) < (CH / 2) * c.ts + 3 && (!hit || c.z > hit[1].z)) hit = [card, c];
    }
    this.picked = null;
    if (!hit) {
      const button = this.buttonAt(x, y);
      this.start = { pointer: e.pointerId, x, y };
      if (button) this.pressing = { button, pointer: e.pointerId, on: true };
      this.done();
      return !!button;
    }
    const [card, c] = hit;
    this.drag = { card, body: c, pointer: e.pointerId, gx: c.x - x, gy: c.y - y, sx: x, sy: y, moved: false, home: this.cards.hand.indexOf(card) };
    this.settle();
    c.z = 99;
    c.ts = this.at!.boardScale * 1.16;
    c.vs += 3;
    S.pick();
    buzz(6);
    this.tell();
    return true;
  }
  move(x: number, y: number, e: PointerEvent): void {
    if (this.pressing?.pointer === e.pointerId) this.pressing.on = this.buttonAt(x, y) === this.pressing.button;
    const d = this.drag;
    if (!d || d.pointer !== e.pointerId) return;
    if (Math.hypot(x - d.sx, y - d.sy) > 7) d.moved = true;
    if (!d.moved) return;
    d.body.tx = x + d.gx;
    d.body.ty = y + d.gy - 14;
    // Over a tab: that board comes in.
    const tab = this.at!.tabs?.findIndex((r) => inside(r, x, y)) ?? -1;
    if (tab >= 0) this.show(tab);
    const over = this.spotAt(d.body.tx, d.body.ty), was = this.hover, gap = this.gap;
    this.hover = over;
    if (over && (over.spot !== was?.spot || over.board !== was.board)) S.over();
    this.settle();
    if (this.gap >= 0 && this.gap !== gap) hiss(2600, 0.02, 0.07);
  }
  up(x: number, y: number, e: PointerEvent): void {
    const press = this.pressing;
    if (press?.pointer === e.pointerId) {
      this.pressing = null;
      if (e.type !== 'pointercancel' && this.buttonAt(x, y) === press.button) press.button === 'fill' ? this.fill() : byTaps(this.props.trial) ? this.askReset() : this.clear();
      return;
    }
    const d = this.drag, { start } = this;
    this.start = null;
    if (!d) {
      if (start?.pointer === e.pointerId && e.type !== 'pointercancel' && Math.hypot(x - start.x, y - start.y) < 10) this.tap(x, y);
      return;
    }
    if (d.pointer !== e.pointerId) return;
    if (e.type === 'pointercancel') return this.letGo();
    if (!d.moved && this.tap(x, y)) return;
    const { tapped } = this;
    const { hover } = this, { card } = d;
    const index = d.moved && !hover ? this.handAt(d.body, this.cards.hand.filter((c) => c !== card).length + 1) : -1;
    this.drag = this.hover = null;
    if (!d.moved) {
      this.send(card);
      this.tapped = tapped; // sending a card does not end the wait for a second tap
    }
    else if (hover) this.put(card, hover);
    else {
      this.change(toHand(this.cards, card, index), this.cards.hand[index] === card);
      this.speak(say.toHand(cardName(card)));
    }
    this.land(card);
    this.done();
  }
  /**
   * True when this was the second of two quick taps. The first one has already done its work, so single taps never wait.
   * On the table that is undone before asking. In the hand it only means that the tapped card went first.
   */
  private tap(x: number, y: number): boolean {
    if (!byTaps(this.props.trial)) return false;
    const zone = zoneAt(this.at!, x, y), was = this.tapped, now = Date.now();
    this.tapped = zone && { at: now, x, y, zone, before: this.cards };
    if (!zone || was?.zone !== zone || now - was.at > TWICE || Math.hypot(x - was.x, y - was.y) * this.pixels() > NEAR[zone]) return false;
    this.drag = this.hover = this.tapped = null;
    this.deafUntil = now + 350;
    if (zone === 'hand') {
      this.settle();
      this.fill();
    } else {
      if (was.before !== this.cards) this.change(was.before);
      this.askReset();
    }
    this.done();
    return true;
  }
  /** Drops nothing anywhere: the card goes back to where it was. */
  private letGo(): void {
    if (!this.drag && !this.picked) return;
    this.drag = this.hover = this.picked = null;
    this.done();
  }
  /** Anywhere off the rows means back to the hand. */
  private spotAt(x: number, y: number): Spot | null {
    const at = this.at!, k = at.boardScale;
    for (let board = 0; board < this.cards.boards.length; board++) {
      if (at.tabs && board !== this.board) continue;
      for (let spot = 0; spot < SPOT_COUNT; spot++) {
        const [a, b] = spotXY(at, board, spot);
        if (Math.abs(a - x) <= 34 * k && Math.abs(b - y) <= 50 * k) return { board, spot };
      }
    }
    return null;
  }

  // ---------- time
  step(dt: number): void {
    this.tick();
    this.beat *= Math.exp(-4 * dt);
    this.clockHop *= Math.exp(-9 * dt);
    for (const c of this.bodies.values()) stepCard(c, dt);
    const at = this.at!, part = 1 - Math.exp(-dt * 13);
    blend(this.table, { y: at.tables[0]!.y, h: at.tables[0]!.h }, part);
    this.seats.forEach((s, i) => {
      blend(s.shape, panelShape(at.panels[i]!), part);
      s.v += (-s.hop * 420 - s.v * 15) * dt;
      s.hop += s.v * dt;
    });
  }
  private tick(): void {
    const was = this.left, left = (this.left = this.timeLeft()), k = Math.ceil(left);
    if (this.doubtAt && Date.now() > this.doubtAt) { // the server never agreed
      this.doubtAt = 0;
      if (this.isSet !== this.props.isSet) { this.become(this.props.isSet); this.layout(); }
    }
    if (this.over) return;
    if (!left) return this.timeUp();
    if (was > 10 !== left > 10) this.tell();
    if (this.phase !== 'play') return;
    if (k <= 10 && k !== Math.ceil(was)) {
      this.beat = this.clockHop = 1;
      S.clock(k);
      if (k <= 5) {
        buzz(k <= 3 ? 30 : 14);
        this.stage!.jolt(5 - k + 1.5);
        for (const card of this.cards.hand) this.bodies.get(card)!.vr += (Math.random() - 0.5) * 5 * feel().tilt;
      } else buzz(6);
      if (k === 10 || k === 5) { this.speak(say.seconds(k)); this.tell(); }
    }
    const half = Math.ceil(left * 2);
    if (left < 5 && half !== Math.ceil(was * 2) && half % 2) {
      this.clockHop = Math.max(this.clockHop, 0.45);
      S.half();
    }
  }
  /** Freezes with the cards where they are, silently: the showdown says who ran out of time. A card in the air goes back first. */
  private timeUp(): void {
    this.asking = false;
    this.hurryFill();
    this.letGo();
    if (this.dealing) { this.endDeal(); this.settle(); }
    this.over = true;
    this.doubtAt = 0;
    this.speak(text.arrange.timeUp);
    this.tell();
  }

  // ---------- drawing
  draw(): void {
    const stage = this.stage!, at = this.at!, wide = at.kind === 'wide', { props } = this;
    const [part, hot] = [Math.min(1, this.left / props.clock), this.left <= 10.01];
    stage.cover(COL.night);
    if (this.oval) this.flame(...drawOval(stage, this.oval, part, hot), hot, part);
    else this.drawFlat(part, hot);
    this.drawSpots();
    if (at.lamp !== null) drawLamp(stage, at.lamp);
    if (at.shelf) drawShelf(stage, at.shelf);
    if (at.tray) frame(stage, at.tray, '#22182e', '#4b3668');
    if (byTaps(props.trial)) this.drawHints();
    const now = Date.now(), totals = [props.me.total, ...props.others.map((o) => o.total)], ranked = new Set(totals).size > 1, best = Math.max(...totals);
    const alone = totals.filter((t) => t === best).length === 1;
    for (const s of this.seats) drawPanel(stage, s, ranked ? placeOf(s.view.total, totals) : null, wide && ranked && alone && s.view.total === best, now);
    if (wide && props.others.length) {
      stage.face(props.me.face, at.you.x + 3, at.you.y + 3, 2, COL.gold);
      const place = ranked ? placeOf(props.me.total, totals) : null;
      if (place) { stage.box(at.you.x - 4, at.you.y + 48, 34, 15, COL.cream); stage.box(at.you.x - 4, at.you.y + 63, 34, 3, '#c9a97c'); stage.text(place, at.you.x + 13, at.you.y + 56, 16, COL.ink); }
    }
    this.drawClock(hot);
    for (const c of [...this.bodies.values()].sort((a, b) => a.z - b.z)) if (Math.abs(c.x - stage.ox) < stage.W) drawCard(stage, c);
    this.drawDread();
    stage.drawPops();
    stage.drawBits();
  }
  /** Phones, tablets and two boards: straight wood along the top, burning down like a fuse. */
  private drawFlat(part: number, hot: boolean): void {
    const stage = this.stage!, at = this.at!, { y, h } = this.table, { W } = stage;
    if (at.kind === 'tall') {
      stage.box(-40, y, W + 80, h, COL.felt);
      for (let i = 0; i < h; i += 8) {
        const r = px((90 + i * 0.36) / 4) * 4;
        stage.box(W / 2 - r, y + i, r * 2, Math.min(8, h - i), COL.feltLit);
      }
      stage.box(-40, y, W + 80, 8, COL.wood);
      stage.box(-40, y + 8, W + 80, 4, COL.wood2);
      stage.box(-40, y + h, W + 80, 4, COL.wood2);
    } else for (const t of at.tables) {
      stage.box(t.x - 4, t.y, t.w + 8, t.h, COL.wood);
      stage.box(t.x, t.y + t.h, t.w, 6, COL.wood2);
      stage.box(t.x, t.y + 8, t.w, t.h - 12, '#591c35');
      stage.box(t.x + 4, t.y + 12, t.w - 8, t.h - 20, '#a8505f');
      stage.box(t.x + 7, t.y + 15, t.w - 14, t.h - 26, COL.felt);
    }
    const from = at.kind === 'tall' ? 0 : at.tables[0]!.x, long = at.kind === 'tall' ? W : at.tables.at(-1)!.x + at.tables.at(-1)!.w - from, end = from + px(long * part);
    for (const t of at.tables) {
      const w = Math.min(t.x + t.w, end) - t.x;
      if (w <= 0) continue;
      stage.box(t.x, y, w, 8, hot ? COL.coral : COL.gold);
      stage.box(t.x, y + 4, w, 4, hot ? COL.red : COL.dk);
    }
    this.flame(end, y + 4, hot, part);
  }
  private flame(x: number, y: number, hot: boolean, part: number): void {
    if (part >= 1 || part <= 0) return;
    const stage = this.stage!;
    if (this.oval) stage.box(x - 6, y - 6, 12, 12, COL.cream);
    else stage.box(x - 4, y - 8, 8, 16, COL.cream);
    if (hot && !still && Math.random() < 0.5 && this.phase === 'play') {
      stage.bits.push({ x, y: y - 2, vx: 20 + Math.random() * 60, vy: -60 - Math.random() * 90, c: [COL.lit, COL.coral, COL.cream][Math.floor(Math.random() * 3)]!, s: 4, l: 0.3 + Math.random() * 0.2 });
    }
  }
  private drawSpots(): void {
    const stage = this.stage!, at = this.at!, g = stage.g, k = at.boardScale, shift = at.kind === 'tall' ? this.table.y - at.tables[0]!.y : 0;
    this.cards.boards.forEach((spots, board) => {
      if (at.tabs && board !== this.board) return;
      const x0 = at.boardX[board]!, last = board === this.cards.boards.length - 1;
      if (at.reset && (at.tabs || !board)) this.drawFeltButton(at.reset, this.cards.boards.length > 1 ? text.arrange.resetBoth : text.arrange.reset, this.canReset(), !!this.pressing?.on && this.pressing.button === 'reset', shift, byTaps(this.props.trial));
      if (at.fill && (at.tabs || last)) this.drawFeltButton(at.fill, this.props.fillName ?? text.arrange.fill, this.canFill(), !!this.pressing?.on && this.pressing.button === 'fill', shift);
      if (at.labels) for (const row of ROW_INDEXES) stage.text(text.cards.rows[row]!, x0 + at.labels.x, spotXY(at, board, [0, 3, 8][row]!)[1] + shift, at.labels.size, '#f0d3d8', { align: 'right' });
      if (at.kind === 'wide' && this.cards.boards.length > 1) {
        const t = at.tables[board]!;
        stage.text(text.arrange.hand(board + 1), t.x + 16, t.y + 27, 20, COL.cream, { align: 'left' });
        const count = text.arrange.placed(spots.filter(Boolean).length);
        if (this.props.trial === 'd' || this.props.trial === 'e') stage.text(count, t.x + 16, t.y + 46, 17, '#f0d3d8', { align: 'left' }); // the right corner belongs to Fill
        else stage.text(count, t.x + t.w - 16, t.y + 27, 17, '#f0d3d8', { align: 'right' });
      }
      for (let spot = 0; spot < SPOT_COUNT; spot++) {
        const [x, y] = spotXY(at, board, spot), on = this.hover?.board === board && this.hover.spot === spot;
        stage.box(x - 29 * k, y + shift - 43 * k, 58 * k, 86 * k, on ? '#8a3654' : '#561a31');
        g.strokeStyle = on ? COL.lit : '#7d2c4a';
        g.lineWidth = on ? 4 : 2;
        g.strokeRect(x - 28 * k, y + shift - 42 * k, 56 * k, 84 * k);
      }
    });
    if (this.phase === 'play' && !this.drag && !this.picked && this.cards.hand.length === this.props.dealt.length) stage.text(text.arrange.hint, at.boardX[at.tabs ? this.board : 0]!, spotXY(at, 0, 5)[1], 24 * Math.min(1, k), '#f0d3d8');
  }
  /** Raised felt when it works, only quiet words when it does not. Never a frame: that would look like a spot for a card. */
  private drawFeltButton(r: Rect, words: string, on: boolean, pressed: boolean, shift: number, icon = false): void {
    const stage = this.stage!, size = wordSize(this.pixels()), { x, w, h } = r, y = r.y + shift + (on && pressed ? 4 : 0);
    if (on) {
      if (!pressed) stage.box(x, y + h - 4, w, 4, '#451126');
      stage.box(x, y + 4, w, h - 8, '#8a3654');
      stage.box(x + 4, y, w - 8, h - 4, '#8a3654');
    }
    if (icon) {
      const { rows } = BITMAPS.reset, scale = this.pixels() * (devicePixelRatio || 1), snap = (v: number) => Math.round(v * scale) / scale, p = snap(2 * Math.max(1, size / 18));
      const x0 = snap(x + w / 2 - (rows[0]!.length * p) / 2), y0 = snap(y + h / 2 - 2 - (rows.length * p) / 2);
      eachRun(BITMAPS.reset, (a, b, n) => stage.box(x0 + a * p, y0 + b * p, n * p, p, on ? COL.cream : '#b98c9c'));
      return;
    }
    stage.g.font = `${size}px 'Jersey 10', monospace`;
    const fits = stage.g.measureText(words).width <= w - 10, cut = words.lastIndexOf(' ', words.length - 1), lines = fits || cut < 0 ? [words] : [words.slice(0, cut), words.slice(cut + 1)];
    lines.forEach((line, i) => stage.text(line, x + w / 2, y + h / 2 - 1 + (i - (lines.length - 1) / 2) * size * 0.92, size, on ? COL.cream : '#b98c9c'));
  }
  /** How to do the two things that have no button. */
  private drawHints(): void {
    if (this.phase !== 'play' || this.drag || this.asking) return;
    const stage = this.stage!, at = this.at!, how = mouse ? 'click' : 'tap', { length } = this.cards.hand;
    if (length === this.props.dealt.length) stage.text(text.arrange.hintFill[how], at.boardX[at.tabs ? this.board : 0]!, spotXY(at, 0, 10)[1], 20 * Math.min(1, at.boardScale), '#f0d3d8');
    else if (!length && !this.late) stage.text(text.arrange.hintReset[how], at.hand.x, at.tray ? at.tray.y + at.tray.h / 2 : at.hand.y, 20, COL.lilac);
  }
  private drawClock(hot: boolean): void {
    const stage = this.stage!, { x, y, box } = this.at!.clock, g = stage.g, k = Math.ceil(this.left), hop = this.clockHop;
    if (box) frame(stage, box, hot ? '#8c2b26' : '#0c0812', hot ? COL.coral : '#4b3668', undefined, 3);
    const z = 1 + hop * (feel().shake ? 0.55 : 0.2) * (box ? 0.5 : 1);
    g.save();
    g.translate(x, y);
    g.scale(z, z);
    g.rotate(hop * (k % 2 ? 0.1 : -0.1) * feel().tilt);
    stage.text(hot ? String(k) : clockText(this.left), 0, 0, box ? 36 : hot ? 54 : 38, hot && !box ? COL.coral : COL.cream, { shadow: '#0c0812' });
    g.restore();
  }
  /** The room closes in. */
  private drawDread(): void {
    if (this.phase !== 'play' || this.left > 10) return;
    const stage = this.stage!, { W } = stage, g = stage.g, tall = this.at!.kind === 'tall', top = tall ? this.table.y + 12 : 0, H = tall ? this.table.y + this.table.h : stage.H, a = (1 - this.left / 10) * 0.5 + this.beat * 0.2;
    const colour = this.left < 5 ? '#8c1226' : '#1a0612';
    for (let i = 0; i < 5; i++) {
      const t = 12 + i * 12;
      g.globalAlpha = a * ((5 - i) / 5) * 0.5;
      stage.box(0, top, t, H - top, colour);
      stage.box(W - t, top, t, H - top, colour);
      stage.box(t, H - t * 0.6, W - 2 * t, t * 0.6, colour);
      stage.box(t, top, W - 2 * t, t * 0.5, colour);
    }
    g.globalAlpha = 1;
  }
}

export const placeOf = (total: number, totals: readonly number[]): string => text.arrange.place[totals.filter((t) => t > total).length]!;
