import { useEffect, useRef, useState } from 'react';
import type { SeatView, TableView } from '@scoop/protocol';
import { Signal, SignalLost } from '../art/icons.tsx';
import { text } from '../text/index.ts';
import { Button, clockText, FaceImg, Page, useSecondsLeft } from '../ui/index.ts';
import { othersAfter } from './flow.ts';

const t = text.signal;
const useHeld = (seat: SeatView, clockOffset: number) => useSecondsLeft(seat.heldUntil === null ? null : seat.heldUntil + clockOffset);

/** What a seat's owner is up to, for the words and the colour. */
export type Whereabouts = 'here' | 'lost' | 'away' | 'returning';
export const whereabouts = (s: SeatView): Whereabouts => (s.away ? (s.returning ? 'returning' : 'away') : s.connected ? 'here' : 'lost');

/** A friend's place at the table while they are gone: PixelDrop for the first minute, then plainly away. `clockOffset` turns server time into this device's. */
export function LostSeat({ seat, clockOffset, small = false }: { seat: SeatView; clockOffset: number; small?: boolean }) {
  const left = useHeld(seat, clockOffset), where = whereabouts(seat), Icon = where === 'here' || where === 'returning' ? Signal : SignalLost;
  return (
    <div className={`lost-seat ${where}${small ? ' small' : ''}`}>
      <FaceImg face={seat.face} size={small ? 2 : 4} gone={where === 'lost' || where === 'away'} />
      <div><span>{seat.name}</span><Icon pixel={small ? 2 : 3} /></div>
      {where !== 'here' && <b>{where === 'lost' ? clockText(left) : where === 'away' ? t.seats.away : t.seats.returning}</b>}
    </div>
  );
}

/** "Teo lost signal  Seat held for 0:48", then "Teo is away  The game goes on." */
export function LostLine({ seat, clockOffset }: { seat: SeatView; clockOffset: number }) {
  const left = useHeld(seat, clockOffset), where = whereabouts(seat);
  return (
    <p className="lost-line">
      {where === 'here' ? <span className="gold-text">{t.back(seat.name)}</span>
        : where === 'returning' ? <span className="gold-text">{t.returning(seat.name)}</span>
        : where === 'away' ? <><span className="warn">{t.away(seat.name)}</span> <span className="quiet">{t.goesOn}</span></>
        : <><span className="warn">{t.lost(seat.name)}</span> {left > 0 && <span className="quiet">{t.heldFor} {clockText(left)}</span>}</>}
    </p>
  );
}

const SAID_FOR = 5000;
/** Says when a friend drops, is away or comes back. A few seconds, over whatever is showing, and it never takes a tap. */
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
  const seat = view.seats.find((s) => s.seat === news?.seat), where = seat && whereabouts(seat);
  const said = !seat || silent ? '' : where === 'here' ? t.back(seat.name) : where === 'returning' ? t.returning(seat.name) : where === 'away' ? `${t.away(seat.name)}. ${t.goesOn}` : t.lost(seat.name);
  return (
    <>
      <div className="unseen" role="status">{said}</div>
      {seat && !silent && <div className="news" aria-hidden><LostLine seat={seat} clockOffset={clockOffset} /></div>}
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

/** Under the screen that is showing, never over it: the way back in for someone away, and the way out of a paused match. */
export function AwayBar({ seat, words, canLeave, onBack, onLeave }: { seat: SeatView; words: boolean; canLeave: boolean; onBack(): void; onLeave(): void }) {
  const where = whereabouts(seat), out = where === 'away';
  if (!out && !canLeave && !(words && where === 'returning')) return null;
  return (
    <aside className="away-bar">
      {words && seat.away && <p role="status" className={out ? 'warn' : 'gold-text'}>{out ? t.youAway : t.nextRound}</p>}
      {(out || canLeave) && (
        <div className="buttons">
          {canLeave && <Button onClick={onLeave}>{t.leave}</Button>}
          {out && <Button look="gold" onClick={onBack}>{t.imBack}</Button>}
        </div>
      )}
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
