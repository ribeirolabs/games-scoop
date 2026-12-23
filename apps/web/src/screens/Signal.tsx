import { useEffect, useRef, useState } from 'react';
import type { SeatView, TableView } from '@scoop/protocol';
import { SignalLost } from '../art/icons.tsx';
import { signed, text } from '../text/index.ts';
import { Button, clockText, FaceImg, Page, useSecondsLeft } from '../ui/index.ts';
import { isIn, isStopped, othersAfter } from './flow.ts';

const t = text.signal;
const useHeld = (seat: SeatView, clockOffset: number) => useSecondsLeft(seat.heldUntil === null ? null : seat.heldUntil + clockOffset);

/** What a seat's owner is up to, for the words and the colour. */
export type Whereabouts = 'here' | 'lost' | 'away' | 'returning';
export const whereabouts = (s: SeatView): Whereabouts => (s.away ? (s.returning ? 'returning' : 'away') : s.connected ? 'here' : 'lost');

/** "Teo lost signal  Seat held for 0:48", then "Teo is away  The game goes on." */
export function LostLine({ seat, clockOffset, then = t.goesOn }: { seat: SeatView; clockOffset: number; then?: string }) {
  const left = useHeld(seat, clockOffset), where = whereabouts(seat);
  return (
    <p className="lost-line">
      {where === 'here' ? <span className="gold-text">{t.back(seat.name)}</span>
        : where === 'returning' ? <span className="gold-text">{t.returning(seat.name)}</span>
        : where === 'away' ? <><span className="warn">{t.away(seat.name)}</span> <span className="quiet">{then}</span></>
        : <><span className="warn">{t.lost(seat.name)}</span> {left > 0 && <span className="quiet">{t.heldFor} {clockText(left)}</span>}</>}
    </p>
  );
}

const SAID_FOR = 5000;
/** `silent` is for screens that show it themselves. Says when a friend drops, is away or comes back. A few seconds, over whatever is showing, and it never takes a tap. */
export function SignalNews({ view, clockOffset, silent }: { view: TableView; clockOffset: number; silent: boolean }) {
  const before = useRef(new Map(view.seats.map((s) => [s.seat, whereabouts(s)])));
  const [news, setNews] = useState<{ seat: number; where: Whereabouts } | null>(null);
  useEffect(() => {
    const changed = view.seats.find((s) => s.seat !== view.you && before.current.has(s.seat) && before.current.get(s.seat) !== whereabouts(s));
    before.current = new Map(view.seats.map((s) => [s.seat, whereabouts(s)]));
    if (changed) setNews({ seat: changed.seat, where: whereabouts(changed) });
  }, [view]);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => setNews(null), SAID_FOR);
    return () => clearTimeout(timer);
  }, [news]);
  const seat = view.seats.find((s) => s.seat === news?.seat), where = seat && whereabouts(seat), then = view.phase === 'finished' ? '' : isStopped(view) ? t.stops : t.goesOn;
  const said = !seat || silent ? '' : where === 'here' ? t.back(seat.name) : where === 'returning' ? t.returning(seat.name) : where === 'away' ? `${t.away(seat.name)}. ${then}` : t.lost(seat.name);
  return (
    <>
      <div className="unseen" role="status">{said}</div>
      {seat && !silent && <div className="news" aria-hidden><LostLine seat={seat} clockOffset={clockOffset} then={then} /></div>}
    </>
  );
}

/** PixelOffline: your own signal is gone. After the held minute the words change, and it keeps trying. */
export function Offline({ heldUntil, arranging, onLeave, onRetry }: { heldUntil: number; arranging: boolean; onLeave(): void; onRetry(): void }) {
  const left = useSecondsLeft(heldUntil);
  const band = useRef<HTMLDivElement>(null);
  // Whatever had the keyboard is covered now.
  useEffect(() => band.current?.focus(), []);
  return (
    <div className="offline">
      <div className="offline-band" role="alertdialog" aria-modal aria-labelledby="offline-title" aria-describedby="offline-say" tabIndex={-1} ref={band}>
        <SignalLost pixel={5} />
        <h2 className="title" id="offline-title">{t.you}</h2>
        <p className="quiet" id="offline-say">{left > 0 ? <>{arranging ? t.safe : t.seat} <span className="gold-text" aria-hidden>{clockText(left)}</span></> : t.late}</p>
        <p className="gold-text trying">{t.trying}<span aria-hidden><i /><i /><i /></span></p>
        <div className="buttons"><Button onClick={onLeave}>{t.leave}</Button><Button look="gold" onClick={onRetry}>{t.now}</Button></div>
      </div>
    </div>
  );
}

/** Under the screen that is showing, never over it: the way back in for someone away. */
export function AwayBar({ seat, words, onBack }: { seat: SeatView; words: boolean; onBack(): void }) {
  const where = whereabouts(seat), out = where === 'away';
  if (!out && !(words && where === 'returning')) return null;
  return (
    <aside className="away-bar">
      {words && seat.away && <p role="status" className={out ? 'warn' : 'gold-text'}>{out ? t.youAway : t.nextRound}</p>}
      {out && <div className="buttons"><Button look="gold" onClick={onBack}>{t.imBack}</Button></div>}
    </aside>
  );
}

/** A round you were not dealt into. The others are playing: this shows how far they are, as they see each other. */
export function Watching({ view, onBack, onLeave }: { view: TableView; onBack(): void; onLeave(): void }) {
  const me = view.seats.find((s) => s.seat === view.you)!, out = whereabouts(me) === 'away';
  return (
    <Page className="watching">
      <div className="column">
        <header>
          <span className={`rim ${out ? 'grey' : 'gold'}`}><FaceImg face={me.face} size={4} gone={out} /></span>
          <div>
            <p className="quiet">{text.menus.game.round(view.round, view.settings.rounds)}</p>
            <h1 className="title">{out ? t.youAway : t.nextRound}</h1>
          </div>
        </header>
        <p className="quiet" role="status">{t.tableGoesOn}</p>
        <ul className="watching-seats">
          {othersAfter(view).map((s) => {
            const where = whereabouts(s), gone = where === 'lost' || where === 'away';
            return (
              <li key={s.seat} className={`seat${gone ? ' lost' : s.set ? ' ready' : ''}`}>
                <span className="seat-face"><FaceImg face={s.face} size={3} gone={gone} /></span>
                <span className="seat-text"><span className="seat-name">{s.name}</span><span className="seat-state">{where === 'here' ? (s.set ? t.seats.set : t.seats.placed(s.placed)) : t.seats[where]}</span></span>
              </li>
            );
          })}
        </ul>
        <div className="buttons"><Button height={60} onClick={onLeave}>{t.leave}</Button>{out && <Button look="gold" height={60} onClick={onBack}>{t.imBack}</Button>}</div>
      </div>
    </Page>
  );
}

/** It can take the place of the table in the middle of a tap. A tap this soon was meant for a card. */
const TOO_SOON = 700;

/**
 * The match has stopped: nobody plays on alone. The one left waits, ends it or leaves, and it goes on by itself when someone
 * is back. Someone away who looks in gets the way back instead.
 */
export function Stopped({ view, onEnd, onBack, onLeave }: { view: TableView; onEnd(): void; onBack(): void; onLeave(): void }) {
  const me = view.seats.find((s) => s.seat === view.you)!, others = othersAfter(view), out = !isIn(me);
  const [early, setEarly] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setEarly(false), TOO_SOON);
    return () => clearTimeout(timer);
  }, []);
  const names = text.arrange.and(others.map((s) => s.name)), left = others.find(isIn);
  return (
    <Page className="watching stopped">
      <div className="column">
        <div className="stopped-words">
          <h1 className="title">{out ? t.youAway : t.stopped.title}</h1>
          {!view.showdown && <p>{t.stopped.off}</p>}
          <p className="quiet">{!out ? t.stopped.wait : left ? t.stopped.theyWait(left.name) : t.stopped.nobody}</p>
          {!out && <p className="gold-text trying">{t.stopped.waitingFor(names)}<span aria-hidden><i /><i /><i /></span></p>}
        </div>
        <ul className="watching-seats">
          {[me, ...others].map((s) => {
            const gone = !isIn(s) || !s.connected, where = whereabouts(s);
            return (
              <li key={s.seat} className={`seat${gone ? ' lost' : ' ready'}`}>
                <span className="seat-face"><FaceImg face={s.face} size={2} gone={gone} /></span>
                <span className="seat-text"><span className="seat-name">{s === me ? text.common.you : s.name}</span>{where !== 'here' && <span className="seat-state">{t.seats[where]}</span>}</span>
                <span className={`seat-total ${s.total < 0 ? 'warn' : 'gold-text'}`}>{signed(s.total)}</span>
              </li>
            );
          })}
        </ul>
        <div className="buttons">
          <Button height={60} disabled={early} onClick={onLeave}>{t.leave}</Button>
          {out ? <Button look="gold" height={60} onClick={onBack}>{t.imBack}</Button> : <Button look="violet" height={60} disabled={early} onClick={onEnd}>{t.stopped.end}</Button>}
        </div>
      </div>
    </Page>
  );
}
