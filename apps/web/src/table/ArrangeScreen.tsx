import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { ArrangeProps, SoloRun } from '../contracts.ts';
import { StageView, wake } from '../kit/index.ts';
import { useSettings } from '../settings.ts';
import { signed, text } from '../text/index.ts';
import { Reset } from '../art/icons.tsx';
import './arrange.css';
import { loose, placed } from './arrangement.ts';
import type { Rect } from './layout.ts';
import { onStreak, RunBoard } from './RunBoard.tsx';
import { clockText } from './panel.ts';
import { Spoken } from './Spoken.tsx';
import { TableScene, type TableView } from './TableScene.ts';

const t = text.arrange;

/** The canvas draws the table and moves the cards. This adds the buttons, the words and the spoken layer. */
export function ArrangeScreen(props: ArrangeProps) {
  const { dealId, others, me, heading, run, open, onEdit, onMenu } = props;
  const scene = useMemo(() => new TableScene(props), [dealId]); // the scene owns the arrangement until the next deal
  useLayoutEffect(() => scene.sync(props));
  const view = useSyncExternalStore(scene.subscribe, scene.snapshot);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current!, off = new AbortController(), { signal } = off, all = { signal, capture: true };
    addEventListener('pointerdown', (e) => scene.otherFinger(e.pointerId), all);
    for (const name of ['blur', 'resize', 'scroll'] as const) addEventListener(name, (e) => { if (name !== 'blur' || e.target === window) scene.forgetPress(); }, all);
    document.addEventListener('visibilitychange', scene.forgetPress, { signal });
    // A menu or a question over the table takes the focus. The table's own parts, and what it sits in, do not count.
    document.addEventListener('focusin', ({ target }) => { if (target instanceof Node && !el.contains(target) && !target.contains(el)) scene.forgetPress(); }, { signal });
    // The browser's own long press: a menu, and on iPhones the magnifier and text selection. Buttons still need their click.
    el.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    el.addEventListener('touchstart', (e) => { if (e.cancelable && !(e.target as Element).closest('button')) e.preventDefault(); }, { signal, passive: false });
    return () => off.abort();
  }, [scene]);
  const { layout: at, scale, phase } = view, two = view.cards.boards.length === 2, wide = at?.kind === 'wide', keys = at?.keys;
  const box = (r: Rect): CSSProperties => ({ left: r.x * scale, top: r.y * scale, width: r.w * scale, height: r.h * scale });
  const free = phase === 'play', slow = arranging(others), turns = !!open && !open.fantasy;

  // Around the top and the bottom row of the board in use, and the middle of the table.
  const x = at?.boardX[at.tabs ? view.board : 0] ?? 0, k = at?.boardScale ?? 1;
  const lines = (row: number): Rect => ({ x: x - 158 * k, y: at!.boardY + (93 * row - 43) * k, w: 316 * k, h: 86 * k });
  const middle: Rect = at ? { x: at.tables[0]!.x, y: at.boardY - 43 * k, w: at.tables.at(-1)!.x + at.tables.at(-1)!.w - at.tables[0]!.x, h: 272 * k } : { x: 0, y: 0, w: 0, h: 0 };

  // Open face: between your turns the button waits, dark, where it is. A hand of Fantasyland can be taken back, like any other.
  const waiting = !(open?.round && !open.fantasy) && phase === 'wait' && (!keys || others.length > 0); // alone on a computer the buttons stay, dark, until the result
  const inBar = (r?: Rect) => (r && at ? { style: box({ ...r, x: r.x - at.bar.x, y: 0 }) } : {});
  const fills = scene.fills && view.toPlace > 0 && !view.filling && phase !== 'wait';
  const main = waiting ? (
    onEdit && others.length > 0 && <button type="button" className="tb-button tb-edit" {...inBar(keys?.set)} disabled={!slow.length} onClick={scene.editHand}>{t.edit}</button>
  ) : (
    // One button for both: what is missing first, then set. It fills only while something has to go down.
    <button type="button" className="tb-button tb-set" data-fill={fills || undefined} {...inBar(keys?.set)} disabled={!free || view.filling || (!fills && !view.complete)} onClick={fills ? scene.fill : scene.setHand}>
      {fills ? t.fill : two ? t.setBoth : turns ? text.open.set(open!.place) : t.set}
    </button>
  );
  const reset = turns ? text.open.takeBack : two ? t.resetBoth : t.reset;
  const by = view.sort === 'rank' ? 'suit' : 'rank'; // the button says what a press will do
  const plain = (r: Rect, label: string, on: boolean, act: () => void) => <button type="button" className="tb-button" {...inBar(r)} aria-disabled={!on} onClick={() => { if (on) act(); }}>{label}</button>;
  const showSort = keys ? !waiting : phase !== 'wait' || wide || turns;
  const sort = showSort && (
    <button type="button" className="tb-button" {...inBar(keys?.sort)} disabled={!free || !view.cards.hand.length} onClick={() => scene.sortBy(by)}>{by === 'rank' ? t.byRank : t.bySuit}</button>
  );
  // Elsewhere a hold means nothing to a keyboard or a screen reader, so they get an unseen button, about where the gesture is.
  // It is never `disabled`: that would throw the keyboard's focus away.
  const key = (r: Rect, label: string, on: boolean, act: () => void) => (
    <button type="button" className="tb-key" style={box(r)} aria-label={label} aria-disabled={!on} onClick={act} />
  );

  return (
    <div ref={root} className={`tb${useSettings().room === 'back-room' ? '' : ' tb-place'}`} style={at ? { '--front-from': `${(at.kind === 'wide' ? at.bar.y - 10 : at.hand.y) * scale}px` } as CSSProperties : undefined} onPointerDown={wake}>
      <div className="tb-inner">
        <div aria-hidden="true"><StageView scene={scene} label="" /></div>
        {at && (
          <div className="tb-over" style={{ '--u': `${scale}px`, '--set': `${at.setWidth * scale}px` } as CSSProperties} data-kind={at.kind}>
            {wide && run ? <RunBoard run={run} two={two} style={box(at.you)} /> : (
              <div className="tb-you" style={wide ? box(at.you) : { ...box(at.you), width: undefined, maxWidth: at.you.w * scale }} data-two={(run && two) || undefined} data-face={(wide && others.length > 0) || undefined}>
                {run && two && <p className="tb-title">{t.run.twoHands}</p>}
                <h1>{heading}{run && two && `. ${soFar(run)}`}</h1>
                {run && !two && <p>{onStreak(run) ? <>{t.run.shortStreak(run.total)} <span className="tb-gold">{text.open.streak(run.streak!)}</span></> : soFar(run)}</p>}
                {others.length > 0 && <p className="tb-total">{text.common.you} <b data-low={me.total < 0 || undefined}>{signed(me.total)}</b></p>}
              </div>
            )}
            <button type="button" className="tb-button tb-guide" style={box(at.guide)} data-menu onClick={onMenu}>{text.menus.game.menu}</button>
            {at.tabs?.map((r, board) => (
              <button key={board} type="button" className="tb-tab" style={box(r)} aria-pressed={view.board === board} onClick={() => scene.show(board)}>
                <span>{t.hand(board + 1)}</span> <small>{t.placed(placed(view.cards, board))}</small>
              </button>
            ))}
            <Spoken scene={scene} view={view} others={others} />
            {!keys && phase === 'play' && key(lines(0), reset, scene.canReset(), scene.askReset)}
            {view.asking && <Asking {...(turns ? { ask: text.open.askReset, yes: text.open.takeBack } : { ask: two ? t.askResetBoth : t.askReset, yes: t.reset })} at={box(middle)} answer={scene.answer} />}
            {at.status && <div className="tb-status" style={box(at.status)}><Status view={view} others={others} open={open} /></div>}
            {wide && phase === 'wait' && !open && others.length > 0 && at.tray && (
              <div className="tb-isset" style={box(at.tray)}>
                <h2>{t.isSet}</h2>
                {onEdit && slow.length > 0 && <p>{t.canChange(t.and(slow.map((o) => o.name)), slow.length > 1)}</p>}
              </div>
            )}
            {keys ? (
              <div className="tb-bar" style={box(at.bar)} data-desk>
                <div className="tb-status" {...inBar(waiting ? keys.waiting : keys.status)}><Status view={view} others={others} open={open} /></div>
                {!waiting && plain(keys.reset, reset, scene.canReset(), scene.askReset)}
                {sort}
                {main}
              </div>
            ) : <div className="tb-bar" style={box(at.bar)}>
              {sort}
              {wide && <div className="tb-status"><Status view={view} others={others} open={open} /></div>}
              {at.clock?.box && <span style={{ flex: 'none', width: (at.clock.box.w + 4) * scale }} />}
              {main || (wide && <span />)}
            </div>}
          </div>
        )}
      </div>
    </div>
  );
}

/** A clock may be running, so this is small, in place, and gone with any tap beside it. */
function Asking({ ask, yes, at, answer }: { ask: string; yes: string; at: CSSProperties; answer(yes: boolean): void }) {
  const box = useRef<HTMLDivElement>(null), title = useId();
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
    return () => from?.focus({ preventScroll: true });
  }, []);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') answer(false);
    if (e.key !== 'Tab') return;
    e.preventDefault(); // two buttons: Tab goes to the other one
    [...box.current!.querySelectorAll('button')].find((b) => b !== document.activeElement)?.focus();
  };
  return (
    <div className="tb-ask" style={at}>
      <div ref={box} role="alertdialog" aria-labelledby={title} onKeyDown={onKey}>
        <h2 id={title}>{ask}</h2>
        <button type="button" className="tb-button" data-first onClick={() => answer(false)}>{t.keep}</button>
        <button type="button" className="tb-button tb-yes" onClick={() => answer(true)}><Reset pixel={2} />{yes}</button>
      </div>
    </div>
  );
}

/** Those everyone is waiting for. Nobody waits for someone who is away. */
const arranging = (others: ArrangeProps['others']) => others.filter((o) => !o.away && !o.set);

const soFar = (run: SoloRun) => t.run.short(run.total, run.bestRun ?? run.bestOne);

/** What a turn asks, before the first card is down: how many go down, and how many out. After that, what is still missing. */
function toDo({ cards }: TableView, { least, place, fixed, fantasy }: NonNullable<ArrangeProps['open']>, missing: number): string {
  const came = cards.hand.length + loose(cards).length;
  if (fantasy || cards.boards[0]!.filter(Boolean).length > fixed.length) return (least < place ? text.open.atLeast : t.toPlace)(missing);
  return text.open.asks(least, place, came);
}

/** One line about what is going on. The most pressing thing wins. */
function Status({ view, others, open }: { view: TableView; others: ArrangeProps['others']; open: ArrangeProps['open'] }): ReactNode {
  const now = useNow(), round = open?.round, slow = arranging(others), here = others.filter((o) => !o.away), lost = here.find((o) => !o.connected);
  if (view.phase === 'over') return <span data-warn>{t.timeUp}</span>;
  if (view.phase === 'deal') return null;
  // In open face their board says it, and your own turn matters more.
  if (lost && !(round && view.phase === 'play')) {
    const left = (lost.heldUntil ?? 0) - now;
    return <><span data-warn>{t.lostSignal(lost.name)}</span>{left > 0 && <span>{t.seatHeld(clockText(left / 1000))}</span>}</>;
  }
  if (open?.gaveUp) return <span>{text.open.gaveUp}{slow.length > 0 && `. ${t.waitingFor(t.and(slow.map((o) => o.name)))}`}</span>;
  if (round && view.phase === 'wait') { const who = others.find((o) => o.seat === round.turn); return <span>{who ? text.open.turnOf(who.name) : t.waitingFor(t.and(slow.map((o) => o.name)))}</span>; }
  if (view.phase === 'wait') return others.length ? <span>{slow.length ? t.waitingFor(t.and(slow.map((o) => o.name))) : t.everyoneSet}</span> : null;
  if (here.length && !slow.length && (!round || open.fantasy)) return <span data-warn>{t.waitingForYou(here.length === 1 ? here[0]!.name : null)}</span>;
  const empty = view.toPlace;
  if (open) return <><span>{open.fantasy ? text.open.fantasyland : `${round ? `${text.open.you} ` : ''}${text.open.turn(open.turn + 1, open.turns)}`}</span> <span data-warn={empty < 0 || undefined}>{empty > 0 ? toDo(view, open, empty) : empty < 0 ? text.open.tooMany(-empty) : text.open.ready(view.cards.hand.length)}</span></>;
  return <span>{empty ? t.toPlace(empty) : t.allPlaced(view.cards.hand.length)}</span>;
}

export function useNow(every = 250): number {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => set(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}
