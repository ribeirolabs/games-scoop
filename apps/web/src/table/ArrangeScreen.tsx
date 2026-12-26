import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { ArrangeProps, SoloRun, TableSleeve } from '../contracts.ts';
import { S, StageView, wake } from '../kit/index.ts';
import { useSettings } from '../settings.ts';
import { signed, text } from '../text/index.ts';
import { AceToTwo, Menu, Reset, Suits, SuitsTwo } from '../art/icons.tsx';
import { Button, Dialog } from '../ui/index.ts';
import './arrange.css';
import { loose, placed } from './arrangement.ts';
import { cornerSize, pointsSize, type Layout, type Rect } from './layout.ts';
import { onStreak, RunBoard } from './RunBoard.tsx';
import { clockText } from './panel.ts';
import { Spoken } from './Spoken.tsx';
import { placeOf, TableScene, type TableView } from './TableScene.ts';
import { fitLine, Held, sideways, upright, useHeldSize } from '../sleeve/Held.tsx';
import { SLEEVE } from '@scoop/rules';
import { isOpenSpecial, swapsOf } from '../solo/sleeve.ts';

const t = text.arrange;

/** The canvas draws the table and moves the cards. This adds the buttons, the words and the spoken layer. */
export function ArrangeScreen(props: ArrangeProps) {
  const { dealId, dealt, others, me, heading, short, run, open, sleeve, onEdit, onMenu, onGiveUp } = props;
  const scene = useMemo(() => new TableScene(props), [dealId]); // the scene owns the arrangement until the next deal
  useLayoutEffect(() => scene.sync(props));
  const view = useSyncExternalStore(scene.subscribe, scene.snapshot);
  const root = useRef<HTMLDivElement>(null), { room, fourColours } = useSettings();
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
  // Special cards: the one lifted out of the corner, by place. Another hand, or one card less, and it is down again.
  const [up, lift] = useState<{ at: number; of: string } | null>(null), of = `${dealId} ${sleeve?.held.map((h) => h.card).join(' ')}`, size = useHeldSize();
  const raised = up?.of === of ? up.at : null, special = raised === null ? undefined : sleeve?.held[raised];
  const own = special && isOpenSpecial(special.use) ? special.use : null; // a card of open face that works now
  useLayoutEffect(() => scene.pickFor(special?.use === 'swap' ? swapsOf(special.card) : own ? (own === 'slip' || own === 'found' ? 1 : 0) : null, own), [scene, special?.use, special?.card]);
  const tapHeld = (at: number) => { wake(); const down = raised === at; (down ? S.drop : S.pick)(); lift(down ? null : { at, of }); };
  // Giving up asks. The hand it was about can be gone by then.
  const [ending, setEnding] = useState<string | null>(null);
  const { layout: at, scale, phase } = view, two = view.cards.boards.length === 2, wide = at?.kind === 'wide';
  const box = (r: Rect): CSSProperties => ({ left: r.x * scale, top: r.y * scale, width: r.w * scale, height: r.h * scale });
  const free = phase === 'play', slow = arranging(others), turns = !!open && !open.fantasy;

  // Around the top row of the board in use, and the middle of the table.
  const x = at?.boardX[at.tabs ? view.board : 0] ?? 0, k = at?.boardScale ?? 1;
  const top: Rect = { x: x - 94 * k, y: (at?.boardY ?? 0) - 43 * k, w: 188 * k, h: 86 * k };
  const middle: Rect = at ? { x: at.tables[0]!.x, y: at.boardY - 43 * k, w: at.tables.at(-1)!.x + at.tables.at(-1)!.w - at.tables[0]!.x, h: 272 * k } : { x: 0, y: 0, w: 0, h: 0 };

  // Open face: between your turns the button waits, dark, where it is. A hand of Fantasyland can be taken back, like any other.
  const waiting = !(open?.round && !open.fantasy) && phase === 'wait' && others.length > 0; // alone the button stays, dark, until the result
  const between = sleeve?.between !== undefined;
  const fills = scene.fills && view.toPlace > 0 && !view.filling && phase !== 'wait';
  // None of these is ever `disabled`: that would throw the keyboard's focus away.
  const button = (r: Rect, label: ReactNode, on: boolean, act: () => void, look = '') => <button type="button" className={`tb-button ${look}`} style={box(r)} aria-disabled={!on} onClick={() => { if (on) act(); }}>{label}</button>;
  // One button for both: it fills the spots, then it sets. While the cards land it waits, so that a second tap cannot set by accident.
  const { ready, ...picked } = scene.picked, came = open ? dealt.length - open.fixed.length : 0;
  const play = () => scene.playCard(special!.card, root.current!.querySelector(`[data-held="${raised}"]`)?.getBoundingClientRect() ?? null, () => (own ? sleeve!.open!.onPlay(raised!, picked) : special!.use === 'swap' ? sleeve!.onSwap(raised!, view.selected) : sleeve!.onPlay(raised!)));
  const main = !at ? null : special?.use === 'swap' ? button(at.main, text.sleeve.swap(view.selected.length), scene.ready && view.selected.length > 0, play, 'tb-main tb-set')
    : own ? button(at.main, { slip: text.sleeve.move, found: text.sleeve.takeBack, fresh: text.sleeve.swap(came), rewind: text.sleeve.goBack }[own], ready, play, 'tb-main tb-set')
    : special?.use === 'play' ? button(at.main, text.sleeve.play, scene.ready, play, 'tb-main tb-set')
    : waiting ? onEdit && button(at.main, t.edit, slow.length > 0, scene.editHand, 'tb-edit')
    : fills ? button(at.main, t.fill, scene.canFill(), scene.fill, 'tb-main')
      : button(at.main, two ? t.setBoth : turns ? text.open.set(open!.place) : t.set, free && view.complete && !view.filling, scene.setHand, 'tb-main tb-set');
  const reset = turns ? text.open.takeBack : two ? t.resetBoth : t.reset;
  // The lit one is how the hand lies now. Just dealt, neither is.
  const sort = (by: 'suit' | 'rank') => (
    <button key={by} type="button" className="tb-sort" style={box(at!.sorts[by])} aria-label={by === 'rank' ? t.byRank : t.bySuit} aria-pressed={view.sort === by && view.cards.hand.length > 0} aria-disabled={!free || !view.cards.hand.length} onClick={() => { if (view.cards.hand.length) scene.sortBy(by); }}>
      {by === 'rank' ? <AceToTwo /> : fourColours ? <Suits /> : <SuitsTwo />}
    </button>
  );
  // Elsewhere a hold means nothing to a keyboard or a screen reader, so they get an unseen button, about where the gesture is.
  const key = (r: Rect, label: string, on: boolean, act: () => void) => (
    <button type="button" className="tb-key" style={box(r)} aria-label={label} aria-disabled={!on} onClick={act} />
  );

  return (<>
    <div ref={root} className={`tb${room === 'back-room' ? '' : ' tb-place'}`} style={at ? { '--front-from': `${(at.kind === 'wide' ? at.bar.y - 10 : at.hand.y) * scale}px` } as CSSProperties : undefined} data-sleeve={!!sleeve || undefined} onPointerDown={wake} onKeyDown={(e) => { if (e.key === 'Escape') lift(null); }}>
      <div className="tb-inner">
        <div aria-hidden="true"><StageView scene={scene} label="" /></div>
        {at && (
          <div className="tb-over" style={{ '--u': `${scale}px` } as CSSProperties} data-kind={at.kind} data-dragging={(!wide && view.dragging) || undefined}>
            {wide && run ? <RunBoard run={run} two={two} style={box(at.you)} /> : (
              <Corner of={{ at, scale, me, others, run, heading, short }} />
            )}
            {(!wide || !run) && (
              <div className="tb-unseen">
                <h1>{run && two && `${t.run.twoHands}. `}{heading}</h1>
                {run && <p>{soFar(run)}</p>}
                {others.length > 0 && <p>{text.common.you} {signed(me.total)}</p>}
              </div>
            )}
            <button type="button" className="tb-guide" style={box(at.guide)} aria-label={text.menus.game.menu} data-menu onClick={onMenu}><Menu pixel={at.guide.w * scale > 54 ? 4 : 3} /></button>
            {at.tabs?.map((r, board) => (
              <button key={board} type="button" className="tb-tab" style={box(r)} aria-pressed={view.board === board} onClick={() => scene.show(board)}>
                <span>{t.hand(board + 1)}</span> <small>{t.placed(placed(view.cards, board))}</small>
              </button>
            ))}
            {!between && <Spoken scene={scene} view={view} others={others} />}
            {!at.reset && phase === 'play' && key(top, reset, scene.canReset(), scene.askReset)}
            {view.asking && <Asking {...(turns ? { ask: text.open.askReset, yes: text.open.takeBack } : { ask: two ? t.askResetBoth : t.askReset, yes: t.reset })} at={box(middle)} answer={scene.answer} />}
            {wide && phase === 'wait' && !open && others.length > 0 && at.tray && (
              <div className="tb-isset" style={box(at.tray)}>
                <h2>{t.isSet}</h2>
                {onEdit && slow.length > 0 && <p>{t.canChange(t.and(slow.map((o) => o.name)), slow.length > 1)}</p>}
              </div>
            )}
            {sleeve && <Held held={sleeve.held.map((h) => h.card)} up={raised} onTap={tapHeld} fresh={sleeve.fresh} style={wide ? sideways(at.reset ? 104 : 66, 16 * scale) : upright(size, `${(at.tables[0]!.y + at.tables[0]!.h) * scale - 4}px`)} />}
            {!between && <div className="tb-bar">
              {!waiting && (['suit', 'rank'] as const).map(sort)}
              {special ? <Line words={lineOf(special, came)} width={at.status.w * scale} style={box(at.status)} />
                : <div className="tb-status" style={box(waiting ? at.waiting : at.status)}><Status view={view} others={others} open={open} double={!!sleeve?.double} width={sleeve && at.status.w * scale} /></div>}
              {/* Always there and always the same, whatever the cards are, so it is no hint. Lost and found shows its cards in that place. */}
              {at.giveUp && onGiveUp && own !== 'found' && <button type="button" className="tb-sort tb-give-up" style={box(at.giveUp)} onClick={() => { if (!view.dragging) { S.over(); setEnding(dealId); } }}>{text.open.giveUp}</button>}
              {at.reset && !waiting && !own && button(at.reset, reset, scene.canReset(), scene.askReset, 'tb-reset')}
              {main}
            </div>}
            {sleeve && <p className="tb-unseen" role="status">{special && text.sleeve.aloud.ready(lineOf(special, came), text.sleeve.cards[special.card].does)}</p>}
          </div>
        )}
      </div>
      {sleeve?.dusk && <div className="sleeve-dusk" />}
    </div>
    {ending === dealId && onGiveUp && <GiveUp onStay={() => setEnding(null)} onYes={() => { setEnding(null); onGiveUp(); }} />}
  </>);
}

/** A panel of the browser's own, so Escape and the phone's Back mean no. The table stays in sight, with its clock. */
function GiveUp({ onStay, onYes }: { onStay(): void; onYes(): void }) {
  return (
    <Dialog label={text.open.askGiveUp} className="give-up" onClose={onStay}>
      <h2 className="title">{text.open.askGiveUp}</h2>
      <p>{text.open.giveUpSay}</p>
      <div className="buttons"><Button data-first onClick={onStay}>{text.open.playOn}</Button><Button onClick={onYes}>{text.open.giveUp}</Button></div>
    </Dialog>
  );
}

/** What a lifted special card needs, or when it works. As large as it fits. */
const lineOf = ({ card, use }: TableSleeve['held'][number], came: number): string => { const { name } = text.sleeve.cards[card]; if (use === 'play' && (card === 'more' || card === 'double')) return text.sleeve.playLine[card](name, SLEEVE.foul); return text.sleeve.line[use](name, use === 'fresh' ? came : swapsOf(card)); };
function Line({ words, width, style }: { words: string; width: number; style: CSSProperties }) {
  return <div className="tb-status" style={style}><span style={{ fontSize: fitLine(words, width, 20) }}>{words}</span></div>;
}

/**
 * How it goes, for the eye only. Upright it lies on the table beside the top row: the points, then two short lines. On a
 * computer, with friends, it stands beside your face.
 */
function Corner({ of: { at, scale, me, others, run, heading, short } }: { of: Pick<ArrangeProps, 'me' | 'others' | 'run' | 'heading' | 'short'> & { at: Layout; scale: number } }) {
  const place: CSSProperties = { left: at.you.x * scale, top: at.you.y * scale, width: at.you.w * scale, height: at.you.h * scale };
  if (at.kind === 'wide') return (
    <div className="tb-you" style={place} data-face aria-hidden="true">
      <p>{heading}</p>
      <p className="tb-total">{text.common.you} <b data-low={me.total < 0 || undefined}>{signed(me.total)}</b></p>
    </div>
  );
  const totals = [me.total, ...others.map((o) => o.total)], points = run && run.total >= 0 ? String(run.total) : signed(me.total), best = run ? run.bestRun ?? run.bestOne : null;
  const size = cornerSize(at, short.longest);
  return (
    <div className="tb-corner" style={{ ...place, fontSize: size * scale }} aria-hidden="true">
      <b data-low={me.total < 0 || undefined} style={{ fontSize: pointsSize(at, size, points.length) * scale, lineHeight: `${(size * scale * 40) / 18}px` }}>{points}</b>
      <p>{short.heading}</p>
      {run && onStreak(run) ? <p className="tb-gold">{text.open.streak(run.streak!)}</p> : run ? best !== null && <p>{t.run.best(best)}</p> : new Set(totals).size > 1 && <p>{placeOf(me.total, totals)}</p>}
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

const soFar = (run: SoloRun) => (onStreak(run) ? `${t.run.shortStreak(run.total)} ${text.open.streak(run.streak!)}` : t.run.short(run.total, run.bestRun ?? run.bestOne));

/** What a turn asks, before the first card is down: how many go down, and how many out. After that, what is still missing. */
function toDo({ cards }: TableView, { least, place, fixed, fantasy }: NonNullable<ArrangeProps['open']>, missing: number): string {
  const came = cards.hand.length + loose(cards).length;
  if (fantasy || cards.boards[0]!.filter(Boolean).length > fixed.length) return (least < place ? text.open.atLeast : t.toPlace)(missing);
  return text.open.asks(least, place, came);
}

/** One line about what is going on. The most pressing thing wins. */
function Status({ view, others, open, double, width }: { view: TableView; others: ArrangeProps['others']; open: ArrangeProps['open']; double: boolean; /** Beside special cards, in screen pixels. */ width?: number | undefined }): ReactNode {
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
  if (open && width !== undefined) {
    const what = empty > 0 ? toDo(view, open, empty) : empty < 0 ? text.open.tooMany(-empty) : text.open.ready(view.cards.hand.length), long = `${open.fantasy ? `${text.open.fantasyland}.` : text.open.turn(open.turn + 1, open.turns)} ${what}`;
    const words = open.fantasy || fitLine(long, width, 20) >= 18 ? long : `${text.open.turnShort(open.turn + 1, open.turns)} ${what}`.trim();
    return <span data-warn={empty < 0 || undefined} style={{ fontSize: fitLine(words, width, 20) }}>{words}</span>;
  }
  if (open) return <><span>{open.fantasy ? text.open.fantasyland : `${round ? `${text.open.you} ` : ''}${text.open.turn(open.turn + 1, open.turns)}`}</span> <span data-warn={empty < 0 || undefined}>{empty > 0 ? toDo(view, open, empty) : empty < 0 ? text.open.tooMany(-empty) : text.open.ready(view.cards.hand.length)}</span></>;
  return <><span>{empty ? t.toPlace(empty) : t.allPlaced(view.cards.hand.length)}</span>{double && <span className="tb-double">{text.sleeve.counts}</span>}</>;
}

export function useNow(every = 250): number {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => set(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}
