import { suitOf, valueOf, type Card } from 'poker-hands';
import { ROW_INDEXES, rowOfSpot, SPOT_COUNT, toPlace, type Special, type Spots, type TurnNow } from '@scoop/rules';
import type { ArrangeProps } from '../contracts.ts';
import { buzz, CH, COL, CW, drawCard, feel, hiss, newCard, px, S, stepCard, still, wake, type CardBody, type Scene, type Stage } from '../kit/index.ts';
import { drawBoard, drawRim, drawRoom, drawSlab, drawTable, drawThing, rimOf } from '../rooms/draw.ts';
import { room } from '../rooms/rooms.ts';
import { settings } from '../settings.ts';
import { isOpenSpecial, type OpenSpecial, type Picked } from '../solo/sleeve.ts';
import { calm, drawSpecial, SPARKS, SW } from '../sleeve/draw.ts';
import { curved, drawMeter, straight, type Edge } from '../sleeve/meter.ts';
import { signed, text } from '../text/index.ts';
import { arrange, cardAt, clearBoards, emptyCount, fillRest, inOrder, isComplete, isFixed, landing, loose, moveTo, sortHand, spotOf, strongestFirst, tap, together, toHand, whereIs, type Arrangement, type Place, type Sort, type Spot } from './arrangement.ts';
import { drawLamp, drawShelf } from './corner.ts';
import { Press } from './hold.ts';
import { handXY, inside, layoutTable, leftOutXY, nameBox, spotXY, zoneAt, type Layout, type Rect } from './layout.ts';
import { boardNames } from './names.ts';
import { drawLook, drawOpenSeat, newCards, type OpenSeat } from './openBoards.ts';
import { drawOval, makeOval, P as DOT, type Oval } from './oval.ts';
import { blend, clockText, drawPanel, frame, panelShape, type Seat } from './panel.ts';

export type TableProps = Omit<ArrangeProps, 'heading' | 'short' | 'run' | 'onMenu'>;
/** `over`: the clock ran out. Nothing moves until the server says what happens. */
export type TablePhase = 'deal' | 'play' | 'wait' | 'over';
/** What React needs to draw the buttons and the spoken layer. A new object on every change. */
export interface TableView {
  phase: TablePhase;
  /** How many times cards were dealt here: more than one in open face. */
  deal: number;
  cards: Arrangement;
  /** What each row of each board makes, null for nothing to say. From your own cards, and it goes nowhere. */
  names: readonly (readonly (string | null)[])[];
  complete: boolean;
  /** Cards still to be placed. Below zero in open face when more are down than this turn takes. */
  toPlace: number;
  dragging: boolean;
  /** "Fill the rest" is still laying cards down. Set hand waits, so a stray tap cannot set by accident. */
  filling: boolean;
  /** "Reset the table?" is on screen. */
  asking: boolean;
  /** Lifted, waiting to be told where to go. All in the hand, or all in one row. */
  selected: readonly Card[];
  /** A special card swaps up to this many: a tap picks one, wherever it lies. null while none is lifted. */
  picking: number | null;
  /** Lost and found is lifted: the cards to choose from. */
  outs: readonly Card[];
  /** Slip: the free spot it goes to. */
  target: number | null;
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
/** `cards` come along, `card` is the one under the finger. `picked`: they are the selection. */
interface Drag { body: CardBody; card: Card; cards: readonly Card[]; picked: boolean; pointer: number; gx: number; gy: number }

/** How long to trust a press before the server agrees, ms. */
const DOUBT = 4000;
/** The ring around a held finger, from its middle, in screen pixels. Wide enough to see past a fingertip. */
const RING = { finger: 46, mouse: 26 };
const DOTS = 16;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
/** Between two cards landing, seconds. */
const RUN = 0.05;
const how = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches ? 'click' : 'tap';
const say = text.arrange.aloud;
export const cardName = (card: Card) => say.card(text.cards.rank[valueOf(card)] ?? String(valueOf(card)), say.suits[suitOf(card)]);
export const spotName = (spot: number) => {
  const row = rowOfSpot(spot);
  return `${text.cards.rows[row]} ${row === 0 ? spot + 1 : ((spot - 3) % 5) + 1}`;
};

/** Survives leaving the screen and coming back in the same round. Solo keeps its own, in `hand`, which another tab may have changed. */
let latest: { id: string; cards: Arrangement; sort: Sort | null } | null = null;
/** How far the edge had filled, so that the next hand goes on from there. */
let meterWas: { runId: string; points: number } | null = null;
/** How long the points of a hand take to run along the edge, seconds. */
const FILL = 0.6;

export class TableScene implements Scene {
  private stage: Stage | null = null;
  private cards: Arrangement;
  private readonly bodies = new Map<Card, CardBody>();
  private begun: boolean;
  private dealing = false;
  /** How many deals there were: an older one stops where it is. */
  private deals = 0;
  /** Open face: discarded, on their way off the table, face down. */
  private leaving: CardBody[] = [];
  private isSet: boolean;
  private doubtAt = 0;
  private over = false;
  private drag: Drag | null = null;
  private hover: Spot | null = null;
  private gap = -1;
  /** Already placed, but still on their way from the hand. null when nothing is being filled. */
  private late: Set<Card> | null = null;
  private selected: readonly Card[] = [];
  /** Where the cards being dragged would land. */
  private aim: readonly Spot[] = [];
  /** Moved, but still waiting to take off: seconds left. They go one after another. */
  private readonly queue = new Map<Card, number>();
  private sort: Sort | null = null;
  private board = 0;
  private at: Layout | null = null;
  private table = { y: 0, h: 0 };
  private oval: Oval | null = null;
  /** The table in a place other than the back room. */
  private placed: Rect | null = null;
  private seats: Seat[] = [];
  /** Open face: the same people, with their cards. */
  private open = new Map<number, OpenSeat>();
  /** Whose board is shown large, by place in `others`. */
  private shown: number | null = null;
  /** Seconds. null without a clock. */
  private left: number | null;
  private beat = 0;
  private asking = false;
  /** A finger that is down, on a card or beside them. Nothing moves until it lets go, slides or has held long enough. */
  private pressed: { at: Press; card: Card | null; zone: 'hand' | 'table' | null; ring: number } | null = null;
  private clockHop = 0;
  private picking: number | null = null;
  /** Which card of open face is lifted. */
  private lifted: OpenSpecial | null = null;
  private target: number | null = null;
  /** What Lost and found can take, on the table while it is lifted. */
  private readonly outs = new Map<Card, CardBody>();
  /** Cards stay where they are until the special card hits the table. */
  private holding = false;
  /** The points on the edge now, and how far each mark is out of shape. */
  private meter = { points: 0, from: 0, t: 1, step: 0, pops: [] as number[] };
  private edge: { of: unknown; is: Edge } | null = null;
  /** A special card on its way from the corner to the middle of the table. `fade`: seconds left, once it goes. */
  private flight: { card: Special; body: CardBody; fade: number | null } | null = null;
  /** Swapped away, until the special card lands on the table. */
  private burning: CardBody[] = [];
  /** Swapped in, and not here yet. */
  private coming = new Set<Card>();
  private plays = 0;
  private said = { text: '', n: 0 };
  private view: TableView;
  private readonly listeners = new Set<() => void>();

  constructor(private props: TableProps) {
    const back = !props.hand && latest?.id === this.id ? latest : null;
    this.cards = back?.cards ?? arrange(props.dealt, props.boards, props.hand?.cards, props.open?.fixed);
    this.sort = back?.sort ?? props.hand?.sort ?? null;
    this.isSet = props.isSet;
    this.left = this.timeLeft();
    this.over = this.left === 0 && !this.watches;
    for (const view of props.others) if (props.open) this.meet(view);
    // Coming back in the middle of a round, even after a reload: no second deal.
    this.begun = !!back || !!props.hand || this.isSet || this.cards.boards.flat().some(Boolean) || (this.left !== null && props.clock! - this.left > 6);
    this.dealing = !this.begun && !this.over;
    if (props.sleeve) {
      const { runId, before, between } = props.sleeve, was = meterWas?.runId === runId ? meterWas.points : between !== undefined ? before : props.me.total;
      this.meter = { ...this.meter, points: was, from: was, t: was === props.me.total ? 1 : 0, pops: props.sleeve.marks.map(() => 0) };
    }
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
      phase: this.phase, deal: this.deals, cards: this.cards, names: this.names(), complete: this.complete, toPlace: this.toPlace, dragging: !!this.drag, filling: !!this.late, asking: this.asking, selected: this.selected, picking: this.picking, outs: [...this.outs.keys()], target: this.target, sort: this.sort, board: this.board,
      layout: this.at, scale: this.stage && this.at ? this.pixels() : 1, hot: this.hot, said: this.said,
    };
  }
  private tell(): void {
    this.view = this.look();
    for (const f of this.listeners) f();
  }
  /** Cards on their way from the hand do not count yet. */
  private names(): (string | null)[][] {
    return this.cards.boards.map((b) => boardNames(b.map((c) => (c && (this.late?.has(c) || this.coming.has(c)) ? null : c))));
  }
  /** The rows that got another name since `was`, for a screen reader. */
  private renamed(was: Arrangement): string {
    const { boards } = this.cards;
    return boards.map((b, i) => {
      const old = boardNames(was.boards[i]!), rows = boardNames(b).flatMap((name, row) => (name === old[row] ? [] : [name ? say.row(text.cards.rows[row]!, name) : say.noName(text.cards.rows[row]!)]));
      return rows.length ? `. ${boards.length > 1 ? `${text.arrange.hand(i + 1)}, ` : ''}${rows.join(', ')}` : '';
    }).join('');
  }
  private speak(t: string): void {
    this.said = { text: t, n: this.said.n + 1 };
  }
  private get phase(): TablePhase {
    return this.over ? 'over' : this.isSet ? 'wait' : this.dealing ? 'deal' : 'play';
  }
  /** This deal, and in open face this turn of it. */
  private get id(): string {
    return `${this.props.dealId} ${this.props.open?.turn ?? ''}`;
  }
  /** Open face takes exactly so many each turn. More can be down for a moment, while they think about which to leave out. */
  private get toPlace(): number {
    return this.props.open ? toPlace(this.cards.boards[0]!, this.turn) : emptyCount(this.cards);
  }
  private get complete(): boolean {
    return this.props.open ? this.toPlace === 0 : isComplete(this.cards);
  }
  /** null without a clock. */
  seconds = (): number | null => this.left;
  private get hot(): boolean {
    return this.left !== null && this.left <= 10;
  }
  private timeLeft = (): number | null => (this.props.deadline === null ? null : Math.max(0, (this.props.deadline - Date.now()) / 1000));
  private pixels(): number {
    return this.stage!.canvas.getBoundingClientRect().width / this.stage!.W;
  }

  /** New props from outside, for the same deal. */
  sync(props: TableProps): void {
    const was = this.props;
    if (props === was) return;
    this.props = props;
    if (props.open && props.sleeve && this.isSameTurn(was)) { if (this.movedInside(was)) this.turnBack(was); }
    else if (props.open && (props.open.turn !== was.open?.turn || props.dealt.join() !== was.dealt.join())) this.nextTurn();
    if (!props.open && props.dealt.join() !== was.dealt.join()) this.swapIn(was.dealt);
    let changed = props.barFrom !== was.barFrom;
    if (props.deadline !== was.deadline) {
      this.left = this.timeLeft();
      if (this.over && this.left !== 0) { this.over = false; changed = true; }
    }
    if (props.isSet !== was.isSet) {
      this.doubtAt = 0;
      changed ||= this.isSet !== props.isSet;
      this.become(props.isSet);
    }
    if (props.open && props.others !== was.others) this.theirCards();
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
  /** Open face with friends, and it is someone else's turn: their clock is not yours. */
  private get watches(): boolean {
    return !!this.props.open?.round && this.props.isSet;
  }
  private meet(view: TableProps['others'][number]): OpenSeat {
    let seat = this.open.get(view.seat);
    if (!seat) {
      this.open.set(view.seat, (seat = { view, came: new Map(), hop: 0, v: 0 }));
      newCards(seat, view.board, -9);
    }
    return seat;
  }
  /** Friends set cards: they land on their boards one after another. */
  private theirCards(): void {
    for (const view of this.props.others) {
      const seat = this.meet(view), n = newCards(seat, view.board, this.stage?.T ?? -9);
      if (view.gaveUp && !seat.view.gaveUp) { S.up(); this.speak(`${view.name} ${text.open.theyGaveUp}`); }
      seat.view = view;
      if (!n || !this.stage) continue;
      seat.v -= 150;
      for (let i = 0; i < n; i++) void this.stage.wait(i * 90).then(() => S.drop());
      this.speak(text.open.hasSet(view.name, view.board!.flatMap((c, spot) => (c && [...seat.came.keys()].slice(-n).includes(c) ? [say.nowAt(cardName(c), spotName(spot))] : [])).join(', ')));
    }
  }
  /** Open face: what was placed stays, what was left over goes, and new cards come. */
  private nextTurn(): void {
    const { props, stage } = this, gone = [...this.bodies].filter(([card]) => !props.dealt.includes(card));
    this.pressed = this.drag = this.hover = this.late = this.sort = null;
    this.selected = [];
    this.queue.clear();
    this.asking = this.over = false;
    if (!props.isSet) this.shown = null;
    this.doubtAt = 0;
    this.isSet = props.isSet;
    this.left = this.timeLeft();
    this.cards = arrange(props.dealt, props.boards, props.hand?.cards, props.open!.fixed);
    for (const [card, c] of gone) {
      this.bodies.delete(card);
      if (stage) this.leaving.push(Object.assign(c, { ty: stage.H + CH * 1.5, tf: 0, held: false, picked: false }));
    }
    this.dealing = !this.isSet && this.cards.hand.length > 0;
    this.begun = false;
    if (!stage) return;
    this.layout();
    if (this.dealing) void this.deal();
  }
  /** Not on to the next turn: this one still, or the one before it again. */
  private isSameTurn = (was: TableProps): boolean => !!was.open && this.props.open!.turn <= was.open.turn && !this.props.isSet;
  /** A special card did something to the cards of this turn, or to those that were set. */
  private movedInside(was: TableProps): boolean {
    const { open, dealt, boards } = this.props;
    return open!.turn !== was.open!.turn || dealt.length !== was.dealt.length || dealt.some((c) => !was.dealt.includes(c)) || open!.fixed.some((c) => boards[0].indexOf(c) !== this.cards.boards[0]!.indexOf(c));
  }
  /** Open face, after a special card: a card moved or came back, all of this turn's are new, or the last turn is there again. */
  private turnBack(was: TableProps): void {
    const { props, stage } = this, { dealt } = props, back = props.open!.turn < was.open!.turn, fresh = dealt.filter((c) => !was.dealt.includes(c)), gone = was.dealt.filter((c) => !dealt.includes(c)), burns = !back && gone.length > 0;
    const moved = props.open!.fixed.find((c) => this.cards.boards[0]!.indexOf(c) !== props.boards[0].indexOf(c)), { aloud } = text.sleeve;
    this.pressed = this.drag = this.hover = this.late = null;
    this.queue.clear();
    this.selected = [];
    if (dealt.length !== was.dealt.length || burns || back) this.sort = null;
    this.cards = arrange(dealt, props.boards, props.hand?.cards ?? (back ? [] : this.cards.hand), props.open!.fixed);
    latest = { id: this.id, cards: this.cards, sort: this.sort };
    this.speak(back ? aloud.rewound(this.cards.hand.map(cardName).join(', ')) : burns ? aloud.swapped(gone.map(cardName).join(', '), fresh.map(cardName).join(', ')) : fresh.length ? aloud.found(fresh.map(cardName).join(', ')) : moved ? say.nowAt(cardName(moved), spotName(props.boards[0].indexOf(moved))) : '');
    for (const card of gone) {
      const c = this.bodies.get(card);
      this.bodies.delete(card);
      if (!c || !stage) continue;
      if (burns) this.burning.push(Object.assign(c, { picked: true }));
      else this.leaving.push(Object.assign(c, { ty: stage.H + CH * 1.5, tf: 0, held: false, picked: false }));
    }
    this.tellHand();
    if (!stage) { this.burning = []; return; }
    for (const card of fresh) {
      const out = this.outs.get(card);
      this.outs.delete(card);
      this.bodies.set(card, Object.assign(out ?? newCard(card, stage.ox, stage.H + CH), { f: 1, tf: 1, picked: false }));
      if (burns) this.coming.add(card);
    }
    this.layout();
    if (burns) for (const card of fresh) { const c = this.bodies.get(card)!; Object.assign(c, { x: c.tx, y: c.ty, r: c.tr, s: c.ts * 0.9 }); }
    if (!this.flight) this.showAll();
  }
  private become(set: boolean): void {
    this.isSet = set;
    if (!set) return;
    this.asking = false;
    this.hurryFill();
    this.selected = [];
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
    this.selected = [];
    this.queue.clear();
    this.leaving = [];
    this.showAll();
    this.pressed = this.drag = this.hover = null;
    this.stage = null;
  }
  layout(): void {
    const stage = this.stage;
    if (!stage) return;
    const { props } = this, boards = props.boards.length === 2 ? 2 : 1, first = !this.at || !this.seats.length;
    const was = this.at, scale = this.pixels();
    const at = (this.at = layoutTable({ W: stage.W, H: stage.H, scale, boards, cards: this.inTurns ? 5 : props.sleeve?.between ?? props.dealt.length, others: props.others.length, waiting: this.isSet, clock: props.deadline !== null || !!props.open?.round, turns: this.inTurns, showing: !!props.open?.round, barFrom: props.barFrom }));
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
    if (!at || !stage || this.over || this.holding) return;
    const outs = leftOutXY(at, this.outs.size), away = this.isSet || (this.outs.size > 0 && outs.instead);
    [...this.outs].forEach(([card, c], i) => { const [x, y] = outs.cards[i]!, picked = this.selected.includes(card); Object.assign(c, { tx: x, ty: y, tr: 0, ts: outs.scale, z: 20 + i, picked }); });
    const { drag, cards } = this, rest = drag ? cards.hand.filter((c) => !drag.cards.includes(c)) : cards.hand;
    // The hand opens a gap where the dragged card would land.
    this.gap = !drag || this.hover || this.missed() ? -1 : this.handAt(drag.body, rest.length + 1);
    const count = rest.length + (this.gap >= 0 ? 1 : 0);
    if (!this.dealing) rest.forEach((card, i) => {
      const j = this.gap >= 0 && i >= this.gap ? i + 1 : i, [x, y, r] = handXY(at, j, count);
      Object.assign(this.bodies.get(card)!, { tx: x, ty: y, tr: r, ts: at.handScale, z: 10 + j });
      // A set hand is 13 cards. The others wait below the edge, for when it is taken back.
      if (away) Object.assign(this.bodies.get(card)!, { ty: stage.H + CH, tr: 0, ...(this.isSet && this.props.open && { tf: 0 }) });
    });
    cards.boards.forEach((spots, board) => spots.forEach((card, spot) => {
      if (!card || drag?.cards.includes(card) || this.late?.has(card)) return;
      const [x, y] = spotXY(at, board, spot);
      Object.assign(this.bodies.get(card)!, { tx: x + this.aside(board), ty: y, tr: 0, ts: at.boardScale * (this.isSet || isFixed(cards, card) ? 0.93 : 1), z: 5 });
    }));
    for (const [card, c] of this.bodies) {
      const dragged = !!drag?.cards.includes(card);
      c.picked = this.selected.includes(card) && !dragged;
      // With a card of open face they only light up: what lies above them stays in sight.
      c.held = (c.picked && !this.lifted) || dragged;
      // It keeps its place in the pile, so it never hides the corner of the next card.
      if (c.picked && !this.lifted) { c.ty -= at.hand.lift * c.ts; if (c.z === 5) c.z = 6; }
    }
    if (!drag) return;
    // The others stick out behind the one under the finger, to the left and up.
    const behind = drag.cards.filter((c) => c !== drag.card), step = Math.min(19, 76 / behind.length);
    behind.forEach((card, i) => {
      const n = behind.length - i;
      Object.assign(this.bodies.get(card)!, { tx: drag.body.tx - n * step, ty: drag.body.ty - n * step * 0.4, tr: -0.02 * n, ts: drag.body.ts, z: 99 - n });
    });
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
    const stage = this.stage!, hand = this.cards.hand.map((c) => this.bodies.get(c)!), n = hand.length, quick = n > 17 ? 0.6 : 1, turn = feel().tilt, mine = ++this.deals;
    this.begun = true;
    latest = { id: this.id, cards: this.cards, sort: null };
    this.tellHand();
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
    if (!this.dealing || mine !== this.deals) return;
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
    this.pressed = null;
    this.asking = false;
    if (!keepSort) this.sort = null;
    else if (this.sort && next.hand !== was.hand) next = sortHand(next, this.sort);
    this.cards = next;
    // What moved is not selected any more, whoever moved it.
    this.selected = this.selected.filter((c) => together(whereIs(was, c), whereIs(next, c)));
    latest = { id: this.id, cards: next, sort: this.sort };
    if (next.boards !== was.boards) this.props.onArrange(this.spots());
    this.tellHand();
  }
  private tellHand(): void {
    this.props.onHand?.({ cards: [...this.cards.hand], sort: this.sort });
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
    void stage.wait(90).then(() => stage.spark(x + this.aside(to.board), y + 36 * at.boardScale, 5, [room().tone.spotOn, room().tone.spotEdge]));
  }
  /** Moves cards to a row or back to the hand, and lets everyone see, hear and feel it. */
  private carry(cards: readonly Card[], next: Arrangement, keepSort = true): void {
    const was = this.cards, tilt = feel().tilt;
    this.change(next, keepSort);
    const went = inOrder(this.cards, cards).filter((c) => { const p = spotOf(was, c), q = spotOf(this.cards, c); return p?.board !== q?.board || p?.spot !== q?.spot; });
    const to = went.length ? spotOf(this.cards, went[0]!) : null;
    const out = went.flatMap((c) => { const q = spotOf(this.cards, c), other = q && cardAt(was, q); return other && !cards.includes(other) ? [other] : []; });
    if (to) this.board = to.board;
    for (const card of out) {
      const c = this.bodies.get(card)!;
      c.vs += 2;
      c.vr += 4 * tilt;
    }
    const one = went[0] ?? cards[0]!;
    const heard = went.length > 1 ? (to ? say.manyTo(went.length, text.cards.rows[rowOfSpot(to.spot)]!, out.length, this.selected.length) : say.manyToHand(went.length))
      : to ? (out[0] ? say.swapped(cardName(one), spotName(to.spot), cardName(out[0])) : say.nowAt(cardName(one), spotName(to.spot)))
        : spotOf(this.cards, one) ? say.putDown(cardName(one), 0) : cards.length > 1 ? say.manyToHand(cards.length) : say.toHand(cardName(one));
    this.speak(heard + this.renamed(was));
    this.landAll(went.length ? went : [one]);
  }
  /** A quick run, not one loud hit. With less motion they go as one, with one sound. */
  private landAll(cards: readonly Card[]): void {
    const run = feel().shake > 0;
    cards.forEach((card, i) => {
      if (!i) this.land(card);
      else if (run) this.queue.set(card, i * RUN);
      else this.bodies.get(card)!.vs -= 2.5;
    });
  }

  // ---------- buttons and keys
  private get free(): boolean {
    return this.phase === 'play' && !this.drag;
  }
  setHand = (): void => {
    wake();
    if (!this.free || this.late || !this.complete) return;
    this.selected = [];
    this.isSet = true;
    this.doubtAt = Date.now() + DOUBT;
    S.drop();
    buzz(12);
    for (const c of this.bodies.values()) c.vs -= 2.5;
    this.speak(this.props.open && this.props.open.turn + 1 !== this.props.open.turns ? text.open.areSet : text.arrange.isSet);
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
    this.sort = by; // the selection stays: select, sort and go on
    this.change(sortHand(this.cards, by));
    this.cards.hand.forEach((card, i) => { this.bodies.get(card)!.vy -= 60 + i * 6; });
    hiss(1800, 0.12, 0.22, 3200);
    this.speak(say.sorted[by]);
    this.done();
  };
  /** Every empty spot gets a card from the hand, like quick taps in a row. The cards are placed at once; only the flight takes time. */
  fill = (): void => {
    wake();
    const was = this.cards, { hand } = was, stage = this.stage;
    if (!this.free || this.late || !this.canFill() || !stage) return;
    this.selected = [];
    this.settle();
    this.change(fillRest(this.cards, this.board));
    const cards = strongestFirst(hand).filter((c) => spotOf(this.cards, c));
    this.speak(say.filled(cards.length, hand.length - cards.length) + this.renamed(was));
    const late = (this.late = new Set(cards));
    this.tell();
    void this.layDown(stage, cards, late);
  };
  private async layDown(stage: Stage, cards: readonly Card[], late: Set<Card>): Promise<void> {
    const together = !feel().shake, gap = cards.length > SPOT_COUNT ? 32 : 52; // less motion: one move, one sound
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
    if (!this.free || !loose(this.cards).length) return;
    this.hurryFill();
    this.selected = [];
    this.change(clearBoards(this.cards));
    hiss(1500, 0.16, 0.3, 700);
    this.speak(say.cleared);
    this.done();
  };
  show = (board: number): void => {
    wake();
    if (board === this.board || !(board in this.cards.boards)) return;
    this.pressed = null;
    this.hurryFill();
    this.board = board;
    S.over();
    this.done();
  };
  /** Enter on a card or a spot: the same as a tap there. */
  press = (target: Spot | { hand: number } | { out: number }): void => {
    wake();
    if (!this.free) return;
    if ('out' in target) this.pickOne([...this.outs.keys()][target.out] ?? null, null);
    else if ('hand' in target) this.tap('hand', this.cards.hand[target.hand] ?? null);
    else this.tap(target, cardAt(this.cards, target));
  };
  /** The table is only emptied after a yes. */
  askReset = (): void => {
    wake();
    if (!this.free || !this.canReset()) return;
    this.hurryFill();
    this.asking = true;
    S.over();
    this.speak(this.inTurns ? text.open.askReset : this.cards.boards.length > 1 ? text.arrange.askResetBoth : text.arrange.askReset);
    this.done();
  };
  answer = (yes: boolean): void => {
    if (!this.asking) return;
    this.asking = false;
    if (yes) this.clear();
    else this.done();
  };
  canReset = (): boolean => this.phase === 'play' && loose(this.cards).length > 0;
  /** Not in a turn that leaves a card out: which one is the whole question. */
  get fills(): boolean {
    const { open } = this.props;
    return !this.inTurns || this.turn.now.length === open!.place;
  }
  canFill = (): boolean => this.phase === 'play' && !this.late && this.fills && this.toPlace > 0;
  /** A few cards at a time, and not a whole hand. */
  private get inTurns(): boolean { return !!this.props.open && !this.props.open.fantasy; }
  /** Open face: what there is to place this turn. */
  private get turn(): TurnNow {
    const { fixed, place, least } = this.props.open!;
    return { now: this.props.dealt.filter((c) => !fixed.includes(c)), place, least };
  }
  putDown = (): void => {
    if (this.free && this.selected.length && this.picking === null) this.tap(null, null);
  };

  // ---------- fingers
  down(x: number, y: number, e: PointerEvent): boolean {
    wake();
    if (this.lookAt(x, y)) return true;
    this.showAll(); // whoever goes on does not wait for it
    if (this.phase !== 'play' || e.button > 0 || e.ctrlKey) return false; // on a Mac, control and click is a right click
    if (this.pressed && !e.isPrimary && this.pressed.at.isQuick) this.finishTap(this.pressed); // two thumbs: the next tap began before this one ended
    if ((this.drag || this.pressed) && !e.isPrimary) { this.pressed?.at.giveUp(); return false; }
    if (this.asking) { this.answer(false); return false; } // a tap beside the question is a no
    if (this.drag) this.letGo(); // its "up" never came
    let hit: [Card, CardBody] | null = null;
    const { selected } = this, { lift } = this.at!.hand; // a lifted card can also be touched where it stood
    // The cards left out lie over everything else while they are there.
    for (const [card, c] of this.outs) if (Math.abs(c.x - x) < (CW / 2) * c.ts + 3 && Math.abs(c.y - y) < (CH / 2) * c.ts + 6 && (!hit || c.z > hit[1].z)) hit = [card, c];
    if (!hit) for (const [card, c] of this.bodies) {
      if (Math.abs(c.x - x) < (CW / 2) * c.ts + 3 && c.y - y < (CH / 2) * c.ts + 3 && y - c.y < (CH / 2 + (selected.includes(card) ? lift : 0)) * c.ts + 3 && (!hit || c.z > hit[1].z)
        // Still on its way between the hand and the table: the finger means what is under it.
        && zoneAt(this.at!, c.x, c.y) === (spotOf(this.cards, card) ? 'table' : 'hand')) hit = [card, c];
    }
    const card = hit && (this.lifted === 'slip' || !isFixed(this.cards, hit[0])) ? hit[0] : null, zone = !card ? zoneAt(this.at!, x, y) : spotOf(this.cards, card) ? 'table' : 'hand';
    this.pressed = { at: new Press(e.pointerId, x, y, e.isPrimary && this.canHold(zone)), card, zone, ring: e.pointerType === 'mouse' ? RING.mouse : RING.finger };
    return true;
  }
  /** A touch on a friend's board shows it large, and the next one, anywhere, puts it away. */
  private lookAt(x: number, y: number): boolean {
    if (!this.props.open?.round || this.drag || this.pressed || this.asking) return false;
    const was = this.shown, hit = this.at!.panels.findIndex((r) => inside(r, x, y));
    this.shown = was === null && hit >= 0 && !this.props.others[hit]!.fantasy ? hit : null;
    if (was === this.shown) return false;
    S.over();
    return true;
  }
  move(x: number, y: number, e: PointerEvent): void {
    const p = this.pressed;
    if (p?.at.pointer === e.pointerId && p.at.slipped(x, y, this.pixels())) {
      this.pressed = null;
      if (p.card && this.picking === null) this.lift(p.card, p.at);
    }
    const d = this.drag;
    if (!d || d.pointer !== e.pointerId) return;
    d.body.tx = x + d.gx;
    d.body.ty = y + d.gy - 14;
    // Over a tab: that board comes in.
    const tab = this.at!.tabs?.findIndex((r) => inside(r, x, y)) ?? -1;
    if (tab >= 0) this.show(tab);
    const over = this.spotAt(d.body.tx, d.body.ty), was = this.hover, gap = this.gap;
    this.hover = over;
    this.aim = !over ? [] : d.cards.length > 1 || isFixed(this.cards, cardAt(this.cards, over)) ? landing(this.cards, d.cards, over).map((l) => l.to) : [over];
    if (over && (over.spot !== was?.spot || over.board !== was.board)) S.over();
    this.settle();
    if (this.gap >= 0 && this.gap !== gap) hiss(2600, 0.02, 0.07);
  }
  up(x: number, y: number, e: PointerEvent): void {
    const p = this.pressed, d = this.drag;
    if (p?.at.pointer === e.pointerId) {
      this.pressed = null;
      if (e.type !== 'pointercancel' && this.free && !this.asking && p.at.isTap && !p.at.slipped(x, y, this.pixels())) this.finishTap(p);
      return;
    }
    if (!d || d.pointer !== e.pointerId) return;
    if (e.type === 'pointercancel') return this.letGo();
    const { hover, cards } = this, missed = this.missed();
    const index = hover ? -1 : this.handAt(d.body, cards.hand.filter((c) => !d.cards.includes(c)).length + 1);
    this.drag = this.hover = null;
    if (missed) S.drop(); // back as they were, still selected, for another go
    else {
      const next = hover ? moveTo(cards, d.cards, hover) : toHand(cards, d.cards, index);
      if (d.picked) this.selected = hover ? this.selected.filter((c) => !together(whereIs(next, c), hover)) : [];
      this.carry(d.cards, next, !!hover || next === cards);
    }
    this.done();
  }
  /** Selected cards from the hand, let go beside the rows and beside the hand. */
  private missed(): boolean {
    const d = this.drag;
    return !!d?.picked && d.cards.length > 1 && !this.hover && whereIs(this.cards, d.card) === 'hand' && zoneAt(this.at!, d.body.tx, d.body.ty) !== 'hand';
  }
  /** The finger slid: the card comes along, and if it is selected all the others too. */
  private lift(card: Card, from: Press): void {
    this.hurryFill();
    const c = this.bodies.get(card)!, picked = this.selected.includes(card), cards = picked ? inOrder(this.cards, this.selected) : [card];
    for (const one of cards) this.queue.delete(one);
    this.drag = { card, cards, picked, body: c, pointer: from.pointer, gx: c.x - from.x, gy: c.y - from.y };
    c.ts = this.at!.boardScale * 1.16;
    this.settle();
    c.z = 99;
    c.ts = this.at!.boardScale * 1.16;
    c.vs += 3;
    S.pick();
    buzz(6);
    this.tell();
  }
  private finishTap({ card, at }: { card: Card | null; at: Press }): void {
    this.pressed = null;
    this.tap(card ? whereIs(this.cards, card) : this.spotAt(at.x, at.y) ?? (zoneAt(this.at!, at.x, at.y) === 'hand' ? 'hand' : null), card);
  }
  private tap(at: Place | null, card: Card | null): void {
    this.hurryFill();
    if (this.picking !== null) return this.pickOne(card, at);
    const was = this.selected, next = tap(this.cards, was, at, card);
    this.pressed = null;
    this.selected = next.selected;
    if (next.cards !== this.cards) this.carry(was, next.cards);
    else if (next.selected.length > was.length) {
      this.bodies.get(card!)!.vs += 3;
      if (at && at !== 'hand') this.board = at.board;
      S.pick();
      buzz(6);
      this.speak(say.picked(cardName(card!), next.selected.length));
    } else if (was.length) {
      S.drop();
      this.speak(card && was.includes(card) ? say.putDown(cardName(card), next.selected.length) : say.nothing);
    } else return;
    this.done();
  }
  // ---------- special cards
  /** A swap is lifted: taps pick up to so many cards. What was selected stays picked, as far as it goes. null puts it away. */
  pickFor = (most: number | null, card: Special | null = null): void => {
    const lifted = card && isOpenSpecial(card) ? card : null, { stage } = this;
    if (most === this.picking && lifted === this.lifted) return;
    this.pressed = null;
    this.hurryFill();
    this.picking = most;
    this.lifted = lifted;
    this.target = null;
    this.selected = most === null ? [] : lifted ? [] : this.selected.slice(0, most);
    for (const c of this.outs.values()) if (stage) this.leaving.push(Object.assign(c, { ty: stage.H + CH * 1.5, tf: 0, held: false, picked: false }));
    this.outs.clear();
    const { leftOut = [], lastTurn = [] } = this.props.sleeve?.open ?? {};
    // They light up. There is nothing to choose.
    if (lifted === 'rewind') this.selected = lastTurn;
    if (lifted === 'found' && stage && this.at) leftOut.forEach((out, i) => {
      const [x, y] = leftOutXY(this.at!, leftOut.length).cards[i]!;
      this.outs.set(out, Object.assign(newCard(out, x, calm() ? y : y + 60), { f: 1, tf: 1 }));
    });
    this.done();
  };
  /** Slip takes a card that was set, then a free spot. Lost and found takes one of those left out. Any other card of open face takes none. */
  private canPick(card: Card): boolean {
    return this.lifted === 'slip' ? isFixed(this.cards, card) : this.lifted === 'found' ? this.outs.has(card) : !this.lifted;
  }
  /** What was picked, for a card of open face. */
  get picked(): Picked & { ready: boolean } {
    const [card] = this.selected, { target: spot, lifted } = this;
    return { card, spot, ready: this.ready && (lifted === 'slip' ? !!card && spot !== null : lifted !== 'found' || !!card) };
  }
  private pickOne(card: Card | null, at: Place | null): void {
    const { selected } = this, most = this.picking!;
    if (this.lifted === 'slip' && !card && at && at !== 'hand' && !cardAt(this.cards, at) && selected.length) {
      this.target = this.target === at.spot ? null : at.spot;
      if (this.target === null) S.drop();
      else { S.pick(); buzz(6); this.speak(text.sleeve.aloud.chosen(spotName(at.spot))); }
      return this.done();
    }
    if (!card || !this.canPick(card)) return;
    const c = this.outs.get(card) ?? this.bodies.get(card)!;
    if (selected.includes(card)) {
      this.selected = selected.filter((q) => q !== card);
      S.drop();
      this.speak(say.putDown(cardName(card), this.selected.length));
    } else if (selected.length >= most && most > 1) {
      c.vr += 5 * feel().tilt; // no more than it says
      return S.over();
    } else {
      this.selected = most === 1 ? [card] : [...selected, card];
      c.vs += 3;
      S.pick();
      buzz(6);
      this.speak(say.picked(cardName(card), this.selected.length));
    }
    this.done();
  }
  /** Whether a special card can be played now. */
  get ready(): boolean { return this.free && !this.late; }
  /**
   * The special card leaves the corner, `from` in pixels of the page, and `act` does what it does. What came of it is kept
   * by then: the table only shows it.
   */
  playCard = (card: Special, from: DOMRect | null, act: () => void): void => {
    const stage = this.stage, at = this.at;
    if (!this.ready || !stage || !at) return;
    wake();
    this.showAll();
    this.picking = null;
    this.target = null;
    this.asking = false;
    this.speak(text.sleeve.aloud.played(text.sleeve.cards[card].name));
    if (from && !calm()) {
      const k = 1 / this.pixels(), r = stage.canvas.getBoundingClientRect();
      this.holding = isOpenSpecial(card) && card !== 'fresh';
      const body = Object.assign(newCard(null, (from.left + from.width / 2 - r.left) * k, (from.top + from.height / 2 - r.top) * k), { f: 1, tf: 1, tx: at.boardX[0]!, ty: spotXY(at, 0, 5)[1], tr: -0.087, s: (from.width * k) / SW, ts: 140 / SW });
      this.flight = { card, body, fade: null };
      void this.hit(++this.plays);
    } else S.drop();
    act();
    this.done();
  };
  /** It hits the table, what was picked burns, and the new cards come. */
  private async hit(play: number): Promise<void> {
    const stage = this.stage!, { body } = this.flight!, goesOn = () => this.plays === play;
    hiss(700, 0.16, 0.25, 3200);
    body.vs += 4;
    await stage.wait(210);
    if (!goesOn()) return;
    S.slam(false);
    buzz([20, 20, 40]);
    stage.jolt(9);
    stage.hold(feel().stop);
    stage.spark(body.tx, body.ty, 30, SPARKS, 1.1);
    for (const c of this.bodies.values()) c.vy += 40;
    if (this.holding) { this.holding = false; this.settle(); this.tell(); S.sweep(); }
    if (this.burning.length) S.sweep();
    for (const c of this.burning.splice(0)) stage.spark(c.x, c.y, 14, [COL.coral, COL.gold, COL.lit], 0.7);
    await stage.wait(130);
    let i = 0;
    for (const card of [...this.coming]) {
      if (!goesOn()) return;
      this.arrive(card, i++);
      await stage.wait(50);
    }
    if (goesOn()) this.flight!.fade = 0.125;
    await stage.wait(125);
    if (goesOn()) this.showAll();
  }
  private arrive(card: Card, i: number): void {
    const c = this.bodies.get(card)!, stage = this.stage!;
    this.coming.delete(card);
    Object.assign(c, { x: c.tx, y: c.ty - 150, r: c.tr + 0.1, s: c.ts * 1.3, vy: 900 });
    S.land(i);
    buzz(10);
    void stage.wait(70).then(() => stage.spark(c.tx, c.ty, 6, [COL.lit, COL.gold, COL.cream], 0.6));
    this.tell();
  }
  /** Everything that was still on its way is there. */
  private showAll(): void {
    if (!this.flight && !this.burning.length && !this.coming.size) return;
    this.plays++;
    this.flight = null;
    this.holding = false;
    if (this.coming.size) S.sweep();
    for (const c of this.burning.splice(0)) this.stage?.spark(c.x, c.y, 8, [COL.coral, COL.gold], 0.5);
    this.coming.clear();
    this.settle();
    this.tell();
  }
  /** Other cards in the same hand: each new one takes the place of one that went. */
  private swapIn(was: readonly Card[]): void {
    const { dealt } = this.props, gone = was.filter((c) => !dealt.includes(c)), fresh = dealt.filter((c) => !was.includes(c));
    const to = <T extends Card | null>(c: T): T | Card => fresh[gone.indexOf(c!)] ?? c;
    this.pressed = this.drag = this.hover = this.late = null;
    this.queue.clear();
    this.selected = [];
    this.sort = null;
    this.cards = { ...this.cards, boards: this.cards.boards.map((b) => b.map(to)), hand: this.cards.hand.map(to) };
    latest = { id: this.id, cards: this.cards, sort: null };
    this.speak(text.sleeve.aloud.swapped(gone.map(cardName).join(', '), fresh.map(cardName).join(', ')));
    for (const card of gone) { const c = this.bodies.get(card); if (c) this.burning.push(Object.assign(c, { picked: true })); this.bodies.delete(card); }
    if (!this.stage) { this.burning = []; return; }
    for (const card of fresh) { this.bodies.set(card, Object.assign(newCard(card, 0, 0), { f: 1, tf: 1 })); this.coming.add(card); }
    this.settle();
    for (const card of fresh) { const c = this.bodies.get(card)!; Object.assign(c, { x: c.tx, y: c.ty, r: c.tr, s: c.ts * 0.9 }); }
    if (!this.flight) this.showAll();
    this.tell();
  }
  /** The edge the points run along. */
  private edgeNow(): Edge {
    const at = this.at!, stage = this.stage!;
    if (at.kind === 'tall') return straight(stage.W, this.table.y);
    const from = at.reset ? 0.12 : 0.2;
    if (room().scenery) {
      const { rim, P } = rimOf(stage, this.placed ?? at.tables[0]!);
      if (this.edge?.of !== rim) this.edge = { of: rim, is: curved(rim, P, from) };
    } else if (this.edge?.of !== this.oval) this.edge = { of: this.oval, is: curved(this.oval!.rim, DOT, from) };
    return this.edge!.is;
  }
  private stepMeter(dt: number): void {
    const { sleeve, me } = this.props, m = this.meter, stage = this.stage!;
    if (!sleeve) return;
    m.pops = m.pops.map((p) => p * Math.exp(-7 * dt));
    if (m.t >= 1) return;
    const edge = this.edgeNow(), last = sleeve.marks.at(-1)!, end = (points: number) => edge.at(Math.max(0, Math.min(1, points / last)));
    // Between hands it is what there is to look at. While cards are dealt it only moves.
    const gain = me.total - m.from, loud = sleeve.between !== undefined && gain > 0, was = m.points;
    if (!m.t && loud) {
      const [x, y] = end(me.total);
      stage.pops.push({ t: signed(gain), x: Math.max(40, Math.min(stage.W - 90, x + 34)), y: y + 46, c: COL.lit, s: 44, life: 1.3, pop: true });
    }
    m.t = calm() ? 1 : Math.min(1, m.t + dt / FILL);
    m.points = m.from + gain * m.t;
    if (m.t >= 1) meterWas = { runId: sleeve.runId, points: me.total };
    const step = Math.floor(m.t * 9);
    if (loud && step > m.step) S.gain((m.step = step));
    if (gain > 0 && !calm() && m.points < last && Math.random() < 0.35) {
      const [x, y] = end(m.points);
      stage.bits.push({ x, y, vx: -30 - Math.random() * 60, vy: -40 - Math.random() * 90, c: SPARKS[Math.floor(Math.random() * 4)]!, s: 4, l: 0.35 });
    }
    sleeve.marks.forEach((mark, i) => {
      if (was >= mark || m.points < mark) return;
      const [x, y] = end(mark), r = stage.canvas.getBoundingClientRect(), k = this.pixels();
      m.pops[i] = 1;
      stage.spark(x, y, 16, SPARKS, 0.7);
      sleeve.onMark?.(r.left + x * k, r.top + y * k);
    });
  }

  private canHold(zone: 'hand' | 'table' | null): boolean {
    return this.picking === null && zone === 'table' && this.canReset();
  }
  /** Held long enough: the table asks before it resets. Letting go afterwards means nothing. */
  private holdDone(zone: 'hand' | 'table' | null): void {
    this.pressed = null;
    if (!this.canHold(zone)) return;
    S.pick();
    buzz(14);
    this.askReset();
  }
  /** Another finger came down somewhere on the page. */
  otherFinger = (pointer: number): void => {
    if (this.pressed && this.pressed.at.pointer !== pointer) this.pressed.at.giveUp();
  };
  /** The page went away, or something opened over the table. Letting go will mean nothing. */
  forgetPress = (): void => {
    this.pressed = null;
  };
  /** Drops nothing anywhere: the cards go back to where they were. */
  private letGo(): void {
    this.pressed = null;
    this.drag = this.hover = null;
    this.done();
  }
  /** Anywhere off the rows means back to the hand. */
  private spotAt(x: number, y: number): Spot | null {
    const at = this.at!, k = at.boardScale;
    let best: Spot | null = null, near = Infinity;
    for (let board = 0; board < this.cards.boards.length; board++) {
      if (at.tabs && board !== this.board) continue;
      for (let spot = 0; spot < SPOT_COUNT; spot++) {
        const [a, b] = spotXY(at, board, spot);
        const d = Math.hypot(a - x, b - y);
        if (Math.abs(a - x) <= 34 * k && Math.abs(b - y) <= 50 * k && d < near) { near = d; best = { board, spot }; }
      }
    }
    return best;
  }

  // ---------- time
  step(dt: number): void {
    this.tick();
    if (this.pressed && (this.phase !== 'play' || this.asking)) this.pressed = null;
    if (this.pressed?.at.step(dt)) this.holdDone(this.pressed.zone);
    this.stepMeter(dt);
    if (this.flight) { stepCard(this.flight.body, dt, { k: 520, d: 40 }); if (this.flight.fade !== null) this.flight.fade -= dt; }
    this.beat *= Math.exp(-4 * dt);
    this.clockHop *= Math.exp(-9 * dt);
    for (const [card, c] of this.bodies) {
      const wait = this.queue.get(card);
      if (wait === undefined) stepCard(c, dt);
      else if (wait > dt) this.queue.set(card, wait - dt);
      else { this.queue.delete(card); this.land(card); }
    }
    for (const c of this.leaving) stepCard(c, dt);
    for (const c of this.outs.values()) stepCard(c, dt);
    this.leaving = this.leaving.filter((c) => c.y < this.stage!.H + CH);
    const at = this.at!, part = 1 - Math.exp(-dt * 13);
    blend(this.table, { y: at.tables[0]!.y, h: at.tables[0]!.h }, part);
    for (const s of this.open.values()) { s.v += (-s.hop * 420 - s.v * 15) * dt; s.hop += s.v * dt; }
    this.seats.forEach((s, i) => {
      blend(s.shape, panelShape(at.panels[i]!), part);
      s.v += (-s.hop * 420 - s.v * 15) * dt;
      s.hop += s.v * dt;
    });
  }
  private tick(): void {
    const was = this.left, left = (this.left = this.timeLeft());
    if (this.doubtAt && Date.now() > this.doubtAt) { // the server never agreed
      this.doubtAt = 0;
      if (this.isSet !== this.props.isSet) { this.become(this.props.isSet); this.layout(); }
    }
    if (this.over || left === null || was === null) return;
    const k = Math.ceil(left);
    if (!left) return this.watches ? undefined : this.timeUp();
    if (was > 10 !== left > 10) this.tell();
    if (this.phase !== 'play') return;
    if (k <= 10 && k !== Math.ceil(was)) {
      this.beat = this.clockHop = 1;
      S.clock(k);
      if (k <= 5) {
        buzz(k <= 3 ? 30 : 14);
        this.stage!.jolt(5 - k + 1.5);
        if (!this.complete) for (const card of this.cards.hand) this.bodies.get(card)!.vr += (Math.random() - 0.5) * 5 * feel().tilt;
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
    this.selected = [];
    this.queue.clear();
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
    // Without a clock the rim is plain wood.
    const [part, hot] = this.left === null ? [0, false] : [Math.min(1, this.left / props.clock!), this.left <= 10.01];
    const { scenery, wall, tray, rimLow } = room();
    stage.cover(wall);
    if (scenery) this.drawPlace(part, hot);
    else if (this.oval) this.flame(...drawOval(stage, this.oval, part, hot), hot, part);
    else this.drawFlat(part, hot);
    if (props.sleeve) drawMeter(stage, this.edgeNow(), this.meter.points, props.sleeve.marks, this.meter.pops, wide ? 1 / this.pixels() : 1);
    this.drawSpots();
    // The lamp and the cat's shelf belong to the back room. Elsewhere there is company enough.
    if (at.lamp !== null && !scenery) drawLamp(stage, at.lamp);
    if (at.shelf && !scenery) drawShelf(stage, at.shelf);
    if (at.tray) frame(stage, at.tray, tray, scenery ? rimLow : '#4b3668');
    this.drawHints();
    const now = Date.now(), totals = [props.me.total, ...props.others.map((o) => o.total)], ranked = new Set(totals).size > 1, best = Math.max(...totals);
    const alone = totals.filter((t) => t === best).length === 1;
    const round = props.open?.round;
    if (round) props.others.forEach((o, i) => { const s = this.open.get(o.seat); if (s && at.panels[i]) drawOpenSeat(stage, at.panels[i]!, s, { turn: round.turn === o.seat, dealer: round.dealer === o.seat, now }); });
    else for (const s of this.seats) drawPanel(stage, s, ranked ? placeOf(s.view.total, totals) : null, wide && ranked && alone && s.view.total === best, now);
    if (wide && props.others.length) {
      stage.face(props.me.face, at.you.x + 3, at.you.y + 3, 2, COL.gold);
      const place = ranked ? placeOf(props.me.total, totals) : null;
      if (place) { stage.box(at.you.x - 4, at.you.y + 48, 34, 15, COL.cream); stage.box(at.you.x - 4, at.you.y + 63, 34, 3, '#c9a97c'); stage.text(place, at.you.x + 13, at.you.y + 56, 16, COL.ink); }
    }
    this.drawClock(hot);
    // The names lie on the cards of the table. A lifted card goes over them: its rank would be under the name of the row above.
    const cards = [...[...this.bodies].flatMap(([card, c]) => (this.coming.has(card) ? [] : [c])), ...this.burning].sort((a, b) => a.z - b.z), show = (c: CardBody) => { if (Math.abs(c.x - stage.ox) < stage.W) drawCard(stage, c); };
    cards.filter((c) => c.z <= 5).forEach(show);
    this.drawNames();
    this.leaving.forEach(show);
    cards.filter((c) => c.z > 5).forEach(show);
    this.drawOuts();
    this.drawDread();
    this.drawRing();
    this.drawWait();
    if (this.shown !== null && props.others[this.shown]) drawLook(stage, at, props.others[this.shown]!);
    if (this.flight) {
      stage.g.globalAlpha = this.flight.fade === null ? 1 : Math.max(0, Math.min(1, this.flight.fade * 8));
      if (stage.g.globalAlpha) drawSpecial(stage, this.flight.body, this.flight.card);
      stage.g.globalAlpha = 1;
    }
    stage.drawPops();
    stage.drawBits();
  }
  /** Open face, between your turns: where your cards will come, whose turn it is. */
  private drawWait(): void {
    const { open, others } = this.props, at = this.at!;
    if (!open?.round || !this.isSet) return;
    const who = others.find((o) => o.seat === open.round!.turn), says = who ? text.open.turnOf(who.name) : open.round.turn === null ? text.open.waitFantasy : '';
    this.stage!.text(says, at.hand.x, at.tray ? at.tray.y + at.tray.h / 2 : at.hand.y, 24, COL.lilac);
  }
  /** Anywhere but in the back room: what is around the table, then the table. */
  private drawPlace(part: number, hot: boolean): void {
    const stage = this.stage!, at = this.at!, { W, H } = stage, { front } = room(), P = 3, seated = this.seats.length;
    if (at.kind === 'tall') {
      // Alone the table is all there is. Otherwise the room shows around the friends, most of it right of the last one.
      const { y, h } = this.table, last = at.panels.at(-1), end = last && last.x + last.w;
      if (y > 0) drawRoom(stage, { kind: 'tall', hx: end && W - end > 40 ? (W + end) / 2 : W / 2 }, y);
      drawSlab(stage, y);
      if (at.thing) drawThing(stage, at.thing.x, at.thing.y);
      stage.box(-40, y + h, W + 80, H - y - h + 40, front);
      drawRim(stage, -40, y + h, W + 80);
      if (part > 0) {
        stage.box(0, y, W * part, P * 2, hot ? COL.coral : COL.gold);
        stage.box(0, y + P * 2, W * part, P, hot ? COL.red : COL.dk);
      }
      this.flame(W * part, y + 4, hot, part);
      this.plates();
      return;
    }
    const under = at.bar.y - 10;
    if (at.oval) {
      const [t] = at.tables, x = at.boardX[0]!, k = at.boardScale;
      // Without row names the table can be narrower, so that more of the room shows beside the players.
      const half = Math.min(t!.w / 2, clamp(W * 0.335, at.labels ? 292 : 160 * k + 80, 400));
      // Side by side with the score there may be no room on the right. Then the table takes it all.
      const all = !seated && t!.x + t!.w - (x + half) < 96, top = seated && !this.props.open?.round ? 58 : t!.y, r = { x: all ? t!.x : x - half, y: top, w: all ? t!.w : half * 2, h: t!.y + t!.h - top - 4 };
      this.placed = r;
      drawRoom(stage, { kind: 'wide', table: r, bar: under, open: seated < 2, alone: all }, under);
      const end = drawTable(stage, r, part, hot);
      if (!this.props.open?.round) drawThing(stage, x + Math.min(205 * Math.max(1, k), r.w / 2 - 78), spotXY(at, 0, 0)[1] + 4);
      this.flame(...end, hot, part);
    } else for (const t of at.tables) drawBoard(stage, t.x + 3, t.y + 2, t.w - 6, t.h - 10);
    stage.box(-40, under, W + 80, H - under + 40, front);
    drawRim(stage, -40, under, W + 80);
    this.plates();
  }
  /** Words never lie on the room itself. In a wide one their own box is drawn here, because it goes under your face. */
  private plates(): void {
    const stage = this.stage!, { you, kind } = this.at!;
    if (kind !== 'wide' || !this.seats.length) return;
    // The words are HTML and never smaller than 18 pixels, so on a phone on its side they are wide for the table.
    const u = this.pixels();
    stage.g.font = `${clamp(u * 18, 18, 26) / u}px 'Jersey 10'`;
    stage.box(you.x - 6, you.y - 6, 80 + stage.g.measureText(text.menus.game.round(10, 10)).width, 74, COL.night);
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
    if (this.at!.oval) stage.box(x - 6, y - 6, 12, 12, COL.cream);
    else stage.box(x - 4, y - 8, 8, 16, COL.cream);
    if (hot && !still && Math.random() < 0.5 && this.phase === 'play') {
      stage.bits.push({ x, y: y - 2, vx: 20 + Math.random() * 60, vy: -60 - Math.random() * 90, c: [COL.lit, COL.coral, COL.cream][Math.floor(Math.random() * 3)]!, s: 4, l: 0.3 + Math.random() * 0.2 });
    }
  }
  private drawSpots(): void {
    const stage = this.stage!, at = this.at!, { tone } = room(), g = stage.g, k = at.boardScale, shift = at.kind === 'tall' ? this.table.y - at.tables[0]!.y : 0;
    this.cards.boards.forEach((spots, board) => {
      if (at.tabs && board !== this.board) return;
      const x0 = at.boardX[board]!;
      if (at.labels) for (const row of ROW_INDEXES) stage.text(text.cards.rows[row]!, x0 + at.labels.x, spotXY(at, board, [0, 3, 8][row]!)[1] + shift, at.labels.size, tone.label, { align: 'right' });
      if (at.kind === 'wide' && this.cards.boards.length > 1) {
        const t = at.tables[board]!;
        stage.text(text.arrange.hand(board + 1), t.x + 16, t.y + 27, 20, COL.cream, { align: 'left' });
        stage.text(text.arrange.placed(spots.filter(Boolean).length), t.x + t.w - 16, t.y + 27, 17, tone.label, { align: 'right' });
      }
      for (let spot = 0; spot < SPOT_COUNT; spot++) {
        const [x, y] = spotXY(at, board, spot), on = this.target === spot || (!!this.hover && this.aim.some((q) => q.board === board && q.spot === spot));
        stage.box(x - 29 * k, y + shift - 43 * k, 58 * k, 86 * k, on ? tone.spotOn : tone.spot);
        g.strokeStyle = on ? COL.lit : tone.spotEdge;
        g.lineWidth = on ? 4 : 2;
        g.strokeRect(x - 28 * k, y + shift - 42 * k, 56 * k, 84 * k);
      }
    });
    if (this.phase === 'play' && !this.drag && this.picking === null && this.cards.hand.length === this.props.dealt.length) stage.text((this.selected.length ? text.arrange.hintRow : text.arrange.hint)[how], at.boardX[at.tabs ? this.board : 0]!, spotXY(at, 0, 5)[1], 24 * Math.min(1, k), tone.label);
  }
  /**
   * What lies in each row, on a small plate over the bottom edge of its cards. Always the same letters in the same
   * colours, whatever the hand is and however the rows compare. Nothing moves.
   */
  private drawNames(): void {
    const stage = this.stage!, at = this.at!, { tone } = room(), scale = this.pixels();
    this.names().forEach((names, board) => {
      if (at.tabs && board !== this.board) return;
      names.forEach((name, row) => {
        if (!name) return;
        const { x, y, w: most, h, size } = nameBox(at, board, row, scale), middle = x + most / 2;
        stage.g.font = `${size}px 'Jersey 10', monospace`;
        const w = px(stage.g.measureText(name).width) + 12;
        stage.box(middle - w / 2, y + 2, w, h - 4, tone.spot);
        stage.box(middle - w / 2 + 2, y, w - 4, h, tone.spot);
        stage.text(name, middle, y + h / 2 + 1, size, tone.label);
      });
    });
  }
  /** What a tap does now, and how to reset where there is no button for it. */
  private drawHints(): void {
    if (this.phase !== 'play' || this.drag || this.asking || this.picking !== null) return;
    const stage = this.stage!, at = this.at!, picked = this.selected[0], { length } = this.cards.hand;
    if (this.complete && !this.late) {
      if (at.reset && !picked) return;
      // Under the cards left over, or beside them in the tray.
      const say = !picked ? (this.inTurns ? text.open.hintReset : text.arrange.hintReset) : (whereIs(this.cards, picked) === 'hand' ? text.arrange.hintSwap : text.arrange.hintBack)[how], [x, y] = length ? handXY(at, 0, length) : [at.hand.x, at.tray ? at.tray.y + at.tray.h / 2 : at.hand.y];
      // Left of the cards is where Give up is.
      if (length && at.tray && at.giveUp) return stage.text(say, handXY(at, length - 1, length)[0] + (CW / 2) * at.handScale + 24, y, 20, COL.lilac, { align: 'left' });
      if (length && at.tray) return stage.text(say, x - (CW / 2) * at.handScale - 24, y, 20, COL.lilac, { align: 'right' });
      const under = length ? y + (CH / 2) * at.handScale + 26 : y;
      // On a short phone friends' boards leave no room for it.
      if (at.kind === 'tall' && under + 12 > at.status.y) return;
      stage.text(say, at.hand.x, under, 20, COL.lilac);
    }
  }
  /** Lost and found: what earlier turns left out, with a line that says so. */
  private drawOuts(): void {
    if (!this.outs.size) return;
    const { words } = leftOutXY(this.at!, this.outs.size), wide = this.at!.kind === 'wide';
    this.stage!.text(text.sleeve.leftOut, words.x, words.y, Math.max(20, 15 / this.pixels()), wide ? COL.lilac : room().tone.label, { align: words.align });
    for (const c of this.outs.values()) drawCard(this.stage!, c);
  }
  /** Dots that light up around a held finger. With less motion they are all lit at once and stay so. */
  private drawRing(): void {
    const part = this.pressed?.at.progress ?? null;
    if (part === null) return;
    const stage = this.stage!, { at, ring } = this.pressed!, unit = 1 / this.pixels(), lit = still || settings().lessMotion ? DOTS : 1 + Math.floor(part * (DOTS - 1));
    for (let i = 0; i < DOTS; i++) {
      const a = (i / DOTS) * Math.PI * 2, small = ring === RING.mouse ? 0.7 : 1, on = i < lit;
      const x = at.x + Math.round((Math.sin(a) * ring) / 2) * 2 * unit, y = at.y - Math.round((Math.cos(a) * ring) / 2) * 2 * unit;
      const dot = (size: number, colour: string) => stage.box(x - (size * unit) / 2, y - (size * unit) / 2, size * unit, size * unit, colour);
      dot(12 * small, COL.ink);
      dot(on ? 8 * small : 4 * small, on ? COL.gold : COL.panelEdge);
    }
  }
  private drawClock(hot: boolean): void {
    const { clock } = this.at!;
    if (!clock || this.left === null) return;
    const stage = this.stage!, { x, y, box, size, hot: big } = clock, g = stage.g, k = Math.ceil(this.left), hop = this.clockHop;
    if (box) frame(stage, box, hot ? '#8c2b26' : '#0c0812', hot ? COL.coral : '#4b3668', undefined, 3);
    const z = 1 + hop * (feel().shake ? 0.55 : 0.2) * (box ? 0.5 : 1);
    g.save();
    g.translate(x, y);
    g.scale(z, z);
    g.rotate(hop * (k % 2 ? 0.1 : -0.1) * feel().tilt);
    stage.text(hot ? String(k) : clockText(this.left), 0, 0, hot ? big : size, hot && !box ? COL.coral : COL.cream, { shadow: '#0c0812' });
    g.restore();
  }
  /** The room closes in. */
  private drawDread(): void {
    if (this.phase !== 'play' || this.left === null || this.left > 10) return;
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
