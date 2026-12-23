import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { ArrangeProps, SoloRun } from '../contracts.ts';
import { StageView, wake } from '../kit/index.ts';
import { signed, text } from '../text/index.ts';
import { Reset } from '../art/icons.tsx';
import './arrange.css';
import { placed } from './arrangement.ts';
import { byTaps, type Bar, type Rect } from './layout.ts';
import { RunBoard } from './RunBoard.tsx';
import { clockText } from './panel.ts';
import { Spoken } from './Spoken.tsx';
import { TableScene, type TableView } from './TableScene.ts';

const t = text.arrange;

/** The canvas draws the table and moves the cards. This adds the buttons, the words and the spoken layer. */
export function ArrangeScreen(props: ArrangeProps & { /** Dev only: a layout with "Fill the rest", and another name for it. */ trial?: Bar | undefined; fillName?: string | undefined }) {
  const { trial, fillName, dealId, others, me, heading, run, onEdit, onPointsGuide } = props;
  const scene = useMemo(() => new TableScene(props), [dealId]); // the scene owns the arrangement until the next deal
  useLayoutEffect(() => scene.sync(props));
  const view = useSyncExternalStore(scene.subscribe, scene.snapshot);
  const { layout: at, scale, phase } = view, two = view.cards.boards.length === 2, wide = at?.kind === 'wide';
  const box = (r: Rect): CSSProperties => ({ left: r.x * scale, top: r.y * scale, width: r.w * scale, height: r.h * scale });
  const free = phase === 'play', slow = arranging(others);

  const taps = byTaps(trial);
  const oneSort = trial === 'c' || trial === 'd' || trial === 'e' || taps;

  // Around the top and the bottom row of the board in use, and the middle of the table.
  const x = at?.boardX[at.tabs ? view.board : 0] ?? 0, k = at?.boardScale ?? 1;
  const lines = (row: number): Rect => ({ x: x - 158 * k, y: at!.boardY + (93 * row - 43) * k, w: 316 * k, h: 86 * k });
  const middle: Rect = at ? { x: at.tables[0]!.x, y: at.boardY - 43 * k, w: at.tables.at(-1)!.x + at.tables.at(-1)!.w - at.tables[0]!.x, h: 272 * k } : { x: 0, y: 0, w: 0, h: 0 };

  const main = phase === 'wait' ? (
    onEdit && others.length > 0 && <button type="button" className="tb-button tb-edit" disabled={!slow.length} onClick={scene.editHand}>{t.edit}</button>
  ) : (
    <button type="button" className="tb-button tb-set" disabled={!free || !view.complete || view.filling} onClick={scene.setHand}>{!two ? t.set : (trial === 'c' || trial === 'e') && !wide ? t.setBothShort : t.setBoth}</button>
  );
  const fill = trial && (phase !== 'wait' || wide) && (
    <button type="button" className="tb-button tb-fill" aria-disabled={!scene.canFill()} onClick={scene.fill}>{fillName ?? ((trial === 'c' || trial === 'e') && !wide ? t.fillShort : t.fill)}</button>
  );
  // One button for both jobs: Set hand only shows up once the last card has landed.
  const both = trial === 'b' && phase !== 'wait' && (view.cards.hand.length > 0 || view.filling);
  const tools = (phase !== 'wait' || wide) && (oneSort ? [view.sort === 'rank' ? 'suit' as const : 'rank' as const] : (['rank', 'suit'] as const)).map((by) => (
    <button key={oneSort ? 'sort' : by} type="button" className="tb-button" aria-pressed={oneSort ? undefined : view.sort === by} aria-label={by === 'rank' ? t.byRank : t.bySuit} disabled={!free || !view.cards.hand.length} onClick={() => scene.sortBy(by)}>
      {(wide && trial !== 'a') || trial === 'd' || taps ? (by === 'rank' ? t.byRank : t.bySuit) : by === 'rank' ? t.byRankShort : t.bySuitShort}
    </button>
  ));
  const clear = (phase !== 'wait' || wide) && (
    <button type="button" className="tb-button tb-plain" disabled={!free || view.cards.hand.length === props.dealt.length} onClick={scene.clear}>{t.reset}</button>
  );
  // The felt buttons and Fill only go quiet, never `disabled`: that would throw the keyboard's focus away.
  const onFelt = (r: Rect, label: string, on: boolean, act: () => void) => (
    <button type="button" className="tb-key tb-felt" style={box(r)} aria-label={label} aria-disabled={!on} onClick={act} />
  );

  return (
    <div className="tb" onPointerDown={wake}>
      <div className="tb-inner">
        <div aria-hidden="true"><StageView scene={scene} label="" /></div>
        {at && (
          <div className="tb-over" style={{ '--u': `${scale}px`, '--set': `${at.setWidth * scale}px`, '--fill': `${at.fillWidth * scale}px` } as CSSProperties} data-kind={at.kind}>
            {wide && run ? <RunBoard run={run} two={two} style={box(at.you)} /> : (
              <div className="tb-you" style={box(at.you)} data-two={(run && two) || undefined} data-face={(wide && others.length > 0) || undefined}>
                {run && two && <p className="tb-title">{t.run.twoHands}</p>}
                <h1>{heading}{run && two && `. ${soFar(run)}`}</h1>
                {run && !two && <p>{soFar(run)}</p>}
                {others.length > 0 && <p className="tb-total">{text.common.you} <b data-low={me.total < 0 || undefined}>{signed(me.total)}</b></p>}
              </div>
            )}
            <button type="button" className="tb-button tb-guide" style={box(at.guide)} aria-label={t.guide} onClick={onPointsGuide}>{wide ? t.guide : t.guideShort}</button>
            {at.tabs?.map((r, board) => (
              <button key={board} type="button" className="tb-tab" style={box(r)} aria-pressed={view.board === board} onClick={() => scene.show(board)}>
                <span>{t.hand(board + 1)}</span> <small>{t.placed(placed(view.cards, board))}</small>
              </button>
            ))}
            <Spoken scene={scene} view={view} others={others} />
            {at.reset && onFelt(at.reset, two ? t.resetBoth : t.reset, scene.canReset(), taps ? scene.askReset : scene.clear)}
            {/* Two quick taps mean nothing to a keyboard or a screen reader, so they get buttons, where the gestures are. */}
            {trial === 'f' && phase === 'play' && onFelt(lines(0), two ? t.resetBoth : t.reset, scene.canReset(), scene.askReset)}
            {taps && phase === 'play' && onFelt(lines(2), t.fill, scene.canFill(), scene.fill)}
            {view.asking && <AskReset two={two} at={box(middle)} answer={scene.answer} />}
            {at.fill && onFelt(at.fill, fillName ?? t.fill, scene.canFill(), scene.fill)}
            {at.status && <div className="tb-status" style={box(at.status)}><Status view={view} others={others} /></div>}
            {wide && phase === 'wait' && others.length > 0 && at.tray && (
              <div className="tb-isset" style={box(at.tray)}>
                <h2>{t.isSet}</h2>
                {onEdit && slow.length > 0 && <p>{t.canChange(t.and(slow.map((o) => o.name)), slow.length > 1)}</p>}
              </div>
            )}
            {at.sorts && tools && <div className="tb-bar tb-sorts" data-pile={(wide && at.sorts.h * scale > 88) || undefined} style={box(at.sorts)}>{tools}{!wide && clear}</div>}
            <div className="tb-bar" data-trial={trial} style={box(at.bar)}>
              {trial ? !taps && trial !== 'd' && trial !== 'e' && (trial !== 'a' || wide) && clear : tools}{trial ? trial !== 'a' && tools : clear}
              {wide && <div className="tb-status"><Status view={view} others={others} /></div>}
              {at.clock.box && <span style={{ flex: 'none', width: (at.clock.box.w + 4) * scale }} />}
              {!taps && trial !== 'b' && trial !== 'd' && fill}
              {(both ? fill : main) || (wide && <span />)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** The clock goes on, so this is small, in place, and gone with any tap beside it. */
function AskReset({ two, at, answer }: { two: boolean; at: CSSProperties; answer(yes: boolean): void }) {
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
        <h2 id={title}>{two ? t.askResetBoth : t.askReset}</h2>
        <button type="button" className="tb-button" data-first onClick={() => answer(false)}>{t.keep}</button>
        <button type="button" className="tb-button tb-yes" onClick={() => answer(true)}><Reset pixel={2} />{t.reset}</button>
      </div>
    </div>
  );
}

/** Those everyone is waiting for. Nobody waits for someone who is away. */
const arranging = (others: ArrangeProps['others']) => others.filter((o) => !o.away && !o.set);

const soFar = (run: SoloRun) => t.run.short(run.total, run.bestRun ?? run.bestOne);

/** One line about what is going on. The most pressing thing wins. */
function Status({ view, others }: { view: TableView; others: ArrangeProps['others'] }): ReactNode {
  const now = useNow(), slow = arranging(others), here = others.filter((o) => !o.away), lost = here.find((o) => !o.connected);
  if (view.phase === 'over') return <span data-warn>{t.timeUp}</span>;
  if (view.phase === 'deal') return null;
  if (lost) {
    const left = (lost.heldUntil ?? 0) - now;
    return <><span data-warn>{t.lostSignal(lost.name)}</span>{left > 0 && <span>{t.seatHeld(clockText(left / 1000))}</span>}</>;
  }
  if (view.phase === 'wait') return others.length ? <span>{slow.length ? t.waitingFor(t.and(slow.map((o) => o.name))) : t.everyoneSet}</span> : null;
  if (here.length && !slow.length) return <span data-warn>{t.waitingForYou(here.length === 1 ? here[0]!.name : null)}</span>;
  return <span>{t.left(view.cards.hand.length)}</span>;
}

export function useNow(every = 250): number {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => set(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}
