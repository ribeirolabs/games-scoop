import type { SeatIndex } from '@scoop/protocol';
import { CH, COL, CW, drawCard, newCard, S, stepCard, type CardBody, type Scene, type Stage } from '../../kit/index.ts';
import { signed } from '../../text/index.ts';
import { clip, fit, widthOf } from './draw.ts';
import { boardLayout, HEAD, PITCH, ROW_GAP, WORDS, type BoardLayout, type ShownHand } from './hands.ts';

/** Everyone's three rows, laid open. Nothing moves once they have landed. */
export class HandsScene implements Scene {
  private stage!: Stage;
  private lay!: BoardLayout;
  private cards: (CardBody & { board: number; row: number; col: number; of: number })[] = [];
  private placed = false;

  constructor(private readonly hands: readonly ShownHand[], private readonly you: SeatIndex) {}

  enter(stage: Stage): void {
    this.stage = stage;
    this.placed = false;
    this.cards = this.hands.flatMap((h, board) => (h.rows ?? []).flatMap(({ cards }, row) => cards.map((id, col) => ({ ...newCard(id, 0, 0), f: 1, tf: 1, board, row, col, of: cards.length }))));
    S.deal(4);
  }

  layout(): void {
    this.lay = boardLayout(this.stage.W, this.stage.H, this.hands.length);
    for (const c of this.cards) {
      [c.tx, c.ty] = this.spot(c.board, c.row, c.col, c.of);
      c.ts = this.lay.s;
      if (!this.placed) Object.assign(c, { x: c.tx, y: c.ty + 24, s: this.lay.s });
    }
    this.placed = true;
  }

  private spot(board: number, row: number, col: number, of: number): [number, number] {
    const { s, w, at } = this.lay, [x, y] = at[board]!;
    return [x + w / 2 + (col - (of - 1) / 2) * PITCH * s, y + HEAD + row * (CH * s + WORDS + ROW_GAP) + WORDS + (CH * s) / 2];
  }

  step(dt: number): void {
    for (const c of this.cards) stepCard(c, dt);
  }

  draw(): void {
    const { stage, lay } = this;
    stage.cover(COL.night);
    this.hands.forEach((h, i) => this.board(h, i));
    for (const c of this.cards) drawCard(stage, c);
    // The words go over the cards' shadows.
    this.hands.forEach((h, i) => h.rows?.forEach((r, row) => {
      const [x, y] = this.spot(i, row, 0, 1), bonus = r.bonus ? signed(r.bonus) : '', wordY = y - (CH * lay.s) / 2 - WORDS / 2;
      const size = fit(stage, `${r.hand}  ${bonus}`, lay.w - 12, 20), all = widthOf(stage, r.hand, size) + (bonus ? 8 + widthOf(stage, bonus, size) : 0);
      stage.text(r.hand, x - all / 2, wordY, size, COL.cream, { align: 'left' });
      if (bonus) stage.text(bonus, x + all / 2, wordY, size, COL.lit, { align: 'right' });
    }));
  }

  private board(h: ShownHand, i: number): void {
    const { stage } = this, { s, w, h: high, at } = this.lay, [x, y] = at[i]!, me = h.seat === this.you, edge = me ? COL.gold : COL.panelEdge;
    stage.box(x - 4, y, w + 8, high, edge);
    stage.box(x, y - 4, w, high + 8, edge);
    stage.box(x, y, w, high, me ? '#3a1f38' : COL.panel);
    if (h.face) stage.face(h.face, x + 9, y + 8, 1.4, me ? COL.gold : '#8a6aa6');
    const left = x + 52, points = signed(h.points), room = w - 60 - widthOf(stage, points, 32) - 8;
    stage.text(points, x + w - 8, y + 26, 32, h.points < 0 ? COL.coral : h.points > 0 ? COL.lit : COL.lilac, { align: 'right' });
    const name = clip(stage, h.label, room, 16);
    stage.text(name, left, h.mark ? y + 16 : y + 27, fit(stage, name, room, 24), COL.cream, { align: 'left' });
    if (h.mark) {
      const failed = h.status !== 'sat-out', tag = widthOf(stage, h.mark, 18) + 12;
      stage.box(left, y + 28, tag, 20, failed ? COL.coral : COL.lilac);
      stage.text(h.mark, left + 6, y + 38, 18, COL.ink, { align: 'left' });
    }
    // Cards that were never all placed: empty spots, not cards.
    if (!h.rows) for (let row = 0; row < 3; row++) for (let col = 0, of = row ? 5 : 3; col < of; col++) {
      const [cx, cy] = this.spot(i, row, col, of), cw = CW * s, ch = CH * s;
      stage.box(cx - cw / 2, cy - ch / 2, cw, ch, COL.panelShade);
      stage.box(cx - cw / 2 + 2, cy - ch / 2 + 2, cw - 4, ch - 4, '#211830');
    }
  }
}
