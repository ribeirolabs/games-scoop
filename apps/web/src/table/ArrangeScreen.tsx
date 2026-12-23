import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import type { ArrangeProps, SoloRun } from '../contracts.ts';
import { StageView, wake } from '../kit/index.ts';
import { signed, text } from '../text/index.ts';
import './arrange.css';
import { placed } from './arrangement.ts';
import type { Rect } from './layout.ts';
import { RunBoard } from './RunBoard.tsx';
import { clockText } from './panel.ts';
import { Spoken } from './Spoken.tsx';
import { TableScene, type TableView } from './TableScene.ts';

const t = text.arrange;

/** The canvas draws the table and moves the cards. This adds the buttons, the words and the spoken layer. */
export function ArrangeScreen(props: ArrangeProps) {
  const { dealId, others, me, heading, run, onEdit, onPointsGuide } = props;
  const scene = useMemo(() => new TableScene(props), [dealId]); // the scene owns the arrangement until the next deal
  useLayoutEffect(() => scene.sync(props));
  const view = useSyncExternalStore(scene.subscribe, scene.snapshot);
  const { layout: at, scale, phase } = view, two = view.cards.boards.length === 2, wide = at?.kind === 'wide';
  const box = (r: Rect): CSSProperties => ({ left: r.x * scale, top: r.y * scale, width: r.w * scale, height: r.h * scale });
  const free = phase === 'play', slow = arranging(others);

  const main = phase === 'wait' ? (
    onEdit && others.length > 0 && <button type="button" className="tb-button tb-edit" disabled={!slow.length} onClick={scene.editHand}>{t.edit}</button>
  ) : (
    <button type="button" className="tb-button tb-set" disabled={!free || !view.complete} onClick={scene.setHand}>{two ? t.setBoth : t.set}</button>
  );
  const tools = (phase !== 'wait' || wide) && (['rank', 'suit'] as const).map((by) => (
    <button key={by} type="button" className="tb-button" aria-pressed={view.sort === by} aria-label={by === 'rank' ? t.byRank : t.bySuit} disabled={!free || !view.cards.hand.length} onClick={() => scene.sortBy(by)}>
      {wide ? (by === 'rank' ? t.byRank : t.bySuit) : by === 'rank' ? t.byRankShort : t.bySuitShort}
    </button>
  ));
  const clear = (phase !== 'wait' || wide) && (
    <button type="button" className="tb-button tb-plain" aria-label={t.clear} disabled={!free || view.cards.hand.length === props.dealt.length} onClick={scene.clear}>{wide ? t.clear : t.clearShort}</button>
  );

  return (
    <div className="tb" onPointerDown={wake}>
      <div className="tb-inner">
        <div aria-hidden="true"><StageView scene={scene} label="" /></div>
        {at && (
          <div className="tb-over" style={{ '--u': `${scale}px`, '--set': `${at.setWidth * scale}px` } as CSSProperties} data-kind={at.kind}>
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
            {at.status && <div className="tb-status" style={box(at.status)}><Status view={view} others={others} /></div>}
            {wide && phase === 'wait' && others.length > 0 && at.tray && (
              <div className="tb-isset" style={box(at.tray)}>
                <h2>{t.isSet}</h2>
                {onEdit && slow.length > 0 && <p>{t.canChange(t.and(slow.map((o) => o.name)), slow.length > 1)}</p>}
              </div>
            )}
            <div className="tb-bar" style={box(at.bar)}>
              {tools}{clear}
              {wide && <div className="tb-status"><Status view={view} others={others} /></div>}
              {at.clock.box && <span style={{ flex: 'none', width: (at.clock.box.w + 4) * scale }} />}
              {main || (wide && <span />)}
            </div>
          </div>
        )}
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
