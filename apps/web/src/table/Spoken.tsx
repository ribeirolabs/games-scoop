import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { SeatView } from '@scoop/protocol';
import { ROW_INDEXES, rowOfSpot } from '@scoop/rules';
import { signed, text } from '../text/index.ts';
import { isFixed, type Spot } from './arrangement.ts';
import { CH, CW } from '../kit/index.ts';
import { handXY, leftOutXY, spotXY } from './layout.ts';
import { cardName, spotName, type TableScene, type TableView } from './TableScene.ts';

const say = text.arrange.aloud;
type Target = Spot | { hand: number } | { out: number };
interface Key { id: string; target: Target; x: number; y: number; k: number; label: string; picked: boolean }

/**
 * The canvas says nothing to a screen reader and cannot be reached with Tab. This lays an unseen button over every
 * spot and card. Fingers and mice pass through to the canvas.
 */
export function Spoken({ scene, view, others }: { scene: TableScene; view: TableView; others: SeatView[] }) {
  const { layout: at, cards, scale, phase } = view, root = useRef<HTMLDivElement>(null), how = useId();
  const [last, setLast] = useState({ hand: 'h0', board: '' });
  const inHand = useRef(false);
  const card = (id: string) => root.current?.querySelector<HTMLElement>(`[data-id="${id}"]`);

  const boards: Key[][] = at ? cards.boards.map((spots, board) => (at.tabs && board !== view.board ? [] : spots.map((c, spot) => {
    const [x, y] = spotXY(at, board, spot);
    return { id: `b${board}-${spot}`, target: { board, spot }, x, y, k: at.boardScale, label: say.spot(spotName(spot).split(' ')[0]!, Number(spotName(spot).split(' ')[1]), c && (isFixed(cards, c) ? text.open.stays(cardName(c)) : cardName(c))), picked: c ? view.selected.includes(c) : view.target === spot };
  }))) : [];
  const hand: Key[] = at ? cards.hand.map((c, i) => {
    const [x, y] = handXY(at, i, cards.hand.length);
    return { id: `h${i}`, target: { hand: i }, x, y, k: at.handScale, label: cardName(c), picked: view.selected.includes(c) };
  }) : [];
  // Cards on the table are selected: a place to send them, also when the hand is empty.
  if (at && phase === 'play' && view.picking === null && view.selected.some((c) => !cards.hand.includes(c))) hand.push({ id: 'back', target: { hand: cards.hand.length }, x: at.hand.x, y: at.hand.y + (cards.hand.length ? at.hand.rowPitch : 0), k: at.handScale, label: say.back, picked: false });
  // Lost and found: what can be taken back.
  const lost = at && view.outs.length ? leftOutXY(at, view.outs.length) : null;
  const outs: Key[] = lost ? view.outs.map((c, i) => ({ id: `o${i}`, target: { out: i }, x: lost.cards[i]![0], y: lost.cards[i]![1], k: lost.scale, label: cardName(c), picked: view.selected.includes(c) })) : [];
  if (lost?.instead) hand.length = 0;
  const all = [...boards.flat(), ...outs, ...(phase === 'wait' ? [] : hand)];
  // One Tab stop for each board and one for the hand. Arrows do the rest.
  const stops = [...boards, hand].map((group) => group.find((q) => q.id === last.hand || q.id === last.board)?.id ?? group[0]?.id);

  // The last card of the hand is gone: move to the one before it, or with nothing left to place to the button that comes next.
  useEffect(() => {
    if (!inHand.current || document.activeElement !== document.body) return;
    const to = hand.length && !view.complete ? card(hand.at(-1)!.id) : document.querySelector<HTMLElement>('.tb-set[aria-disabled=false]') ?? card(all[0]?.id ?? '');
    to?.focus();
  });

  // Open face: the next cards are here, and the button that set the last ones is dark.
  const { deal } = view;
  useEffect(() => {
    const now = document.activeElement;
    if (deal > 1 && phase === 'play' && (now === document.body || now?.classList.contains('tb-main'))) card('h0')?.focus({ preventScroll: true });
  }, [deal, phase]);

  if (!at) return null;
  const go = (id: string) => card(id)?.focus();
  const onKey = (e: KeyboardEvent, from: Key) => {
    if (e.key === 'Escape') return scene.putDown();
    const [dx, dy] = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key] ?? [0, 0];
    if (!dx && !dy) return;
    e.preventDefault();
    let best: Key | null = null, near = Infinity;
    for (const q of all) {
      const ahead = (q.x - from.x) * dx + (q.y - from.y) * dy, aside = Math.abs((q.x - from.x) * dy) + Math.abs((q.y - from.y) * dx);
      if (ahead < 8 || (dx && aside > 24)) continue;
      const cost = ahead + aside * (dx ? 3 : 0.8);
      if (cost < near) { near = cost; best = q; }
    }
    if (best) go(best.id);
  };
  const buttons = (keys: Key[], stop: string | undefined) => keys.map((q) => (
        <button
          key={q.id} data-id={q.id} type="button" className="tb-key" tabIndex={q.id === stop ? 0 : -1} aria-label={q.label} aria-pressed={q.picked} aria-disabled={phase !== 'play'}
          style={{ left: (q.x - (CW / 2) * q.k) * scale, top: (q.y - (CH / 2) * q.k) * scale, width: CW * q.k * scale, height: CH * q.k * scale }}
          onClick={() => scene.press(q.target)} onKeyDown={(e) => onKey(e, q)}
          onFocus={() => { inHand.current = 'hand' in q.target; if ('out' in q.target) return; setLast((l) => ('hand' in q.target ? { ...l, hand: q.id } : { ...l, board: q.id })); }}
          onBlur={(e) => { if (e.relatedTarget) inHand.current = false; }}
        />
  ));
  const group = (keys: Key[], label: string, stop: string | undefined, name: string) => <div key={name} role="group" aria-label={label} aria-describedby={how}>{buttons(keys, stop)}</div>;
  /** What a row makes belongs to the row, not to each of its cards. */
  const table = (keys: Key[], board: number) => (
    <div key={`b${board}`} role="group" aria-label={say.board(board + 1, boards.length)} aria-describedby={how}>
      {ROW_INDEXES.map((row) => <div key={row} role="group" aria-label={say.row(text.cards.rows[row]!, view.names[board]![row]!)}>{buttons(keys.filter((_, spot) => rowOfSpot(spot) === row), stops[board])}</div>)}
    </div>
  );
  return (
    <section ref={root} aria-label={say.table} className="tb-spoken">
      <p id={how} className="tb-unseen">{say.how}</p>
      {boards.map((keys, i) => keys.length > 0 && table(keys, i))}
      {outs.length > 0 && group(outs, text.sleeve.leftOut, outs[0]!.id, 'outs')}
      {phase !== 'deal' && phase !== 'wait' && group(hand, say.yourHand(cards.hand.length), stops.at(-1), 'hand')}
      <div className="tb-unseen">
        {scene.seconds() !== null && <TimeLeft scene={scene} />}
        {others.length > 0 && (
          <ul aria-label={say.others}>
            {others.map((o) => <li key={o.seat}>{say.player(o.name, signed(o.total), o.away ? text.arrange.away : !o.connected ? say.noSignal : o.set ? text.arrange.setTag : text.arrange.placed(o.placed))}{o.gaveUp && `, ${text.open.theyGaveUp}`}{o.fantasy ? `, ${text.open.fantasyland}` : o.board && ROW_INDEXES.map((row) => `. ${text.open.board(text.cards.rows[row]!, o.board!.flatMap((c, spot) => (c && rowOfSpot(spot) === row ? [cardName(c)] : [])).join(', ') || text.open.noCards)}`).join('')}</li>)}
          </ul>
        )}
        <p aria-live="polite" key="said"><span key={view.said.n}>{view.said.text}</span></p>
      </div>
    </section>
  );
}

/** Never read by itself: a clock that speaks every second would drown the rest. */
function TimeLeft({ scene }: { scene: TableScene }) {
  const [left, set] = useState(() => Math.ceil(scene.seconds() ?? 0));
  useEffect(() => {
    const id = setInterval(() => set(Math.ceil(scene.seconds() ?? 0)), 500);
    return () => clearInterval(id);
  }, [scene]);
  return <p role="timer" aria-live="off">{say.timeLeft(Math.floor(left / 60), left % 60)}</p>;
}
