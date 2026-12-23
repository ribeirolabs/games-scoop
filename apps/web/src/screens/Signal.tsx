import { useEffect, useRef, useState } from 'react';
import type { HostChoice, SeatView, TableView } from '@scoop/protocol';
import { text } from '../text/index.ts';
import { Button, clockText, FaceImg, SignalIcon, useSecondsLeft, useWide } from '../ui/index.ts';

const t = text.signal;

/** A friend's place at the table while they are away: PixelDrop. `clockOffset` turns server time into this device's. */
export function LostSeat({ seat, clockOffset, small = false }: { seat: SeatView; clockOffset: number; small?: boolean }) {
  const left = useSecondsLeft(seat.heldUntil === null ? null : seat.heldUntil + clockOffset);
  return (
    <div className={`lost-seat${small ? ' small' : ''}${seat.connected ? ' back-again' : ''}`}>
      <FaceImg face={seat.face} size={small ? 2 : 4} gone={!seat.connected} />
      <div><span>{seat.name}</span><SignalIcon lit={seat.connected} small={small} /></div>
      {!seat.connected && <b>{clockText(left)}</b>}
    </div>
  );
}

/** "Teo lost signal  Seat held for 0:48" */
export function LostLine({ seat, clockOffset }: { seat: SeatView; clockOffset: number }) {
  const left = useSecondsLeft(seat.heldUntil === null ? null : seat.heldUntil + clockOffset);
  return (
    <p className="lost-line">
      {seat.connected ? <span className="gold-text">{t.back(seat.name)}</span> : <><span className="warn">{t.lost(seat.name)}</span> {left > 0 && <span className="quiet">{t.heldFor} {clockText(left)}</span>}</>}
    </p>
  );
}

const SAID_FOR = 5000;
/** Says when a friend drops or comes back, for a few seconds, over whatever is showing. `quiet` only tells screen readers. */
export function SignalNews({ view, clockOffset, quiet = false }: { view: TableView; clockOffset: number; quiet?: boolean }) {
  const before = useRef(new Map(view.seats.map((s) => [s.seat, s.connected])));
  const [seat, setSeat] = useState<number | null>(null);
  useEffect(() => {
    const changed = view.seats.find((s) => s.seat !== view.you && !s.gone && before.current.has(s.seat) && before.current.get(s.seat) !== s.connected);
    before.current = new Map(view.seats.map((s) => [s.seat, s.connected]));
    if (changed) setSeat(changed.seat);
  }, [view]);
  const shown = view.seats.find((s) => s.seat === seat && !s.gone);
  const connected = shown?.connected;
  useEffect(() => {
    if (seat === null) return;
    const timer = setTimeout(() => setSeat(null), SAID_FOR);
    return () => clearTimeout(timer);
  }, [seat, connected]);
  return (
    <>
      <div className="unseen" role="status">{shown && (shown.connected ? t.back(shown.name) : t.lost(shown.name))}</div>
      {shown && !quiet && <div className="news" aria-hidden><LostLine seat={shown} clockOffset={clockOffset} /></div>}
    </>
  );
}

/** PixelOffline. `heldUntil` is this device's own guess, since the server cannot tell us while we are away. */
export function Offline({ heldUntil, arranging, onLeave, onRetry }: { heldUntil: number; arranging: boolean; onLeave(): void; onRetry(): void }) {
  const left = useSecondsLeft(heldUntil);
  const retry = useRef<HTMLDivElement>(null);
  // Whatever had the keyboard is covered now.
  useEffect(() => retry.current?.focus(), []);
  return (
    <div className="offline">
      <div className="offline-band" role="alertdialog" aria-modal aria-labelledby="offline-title" aria-describedby="offline-say" tabIndex={-1} ref={retry}>
        <SignalIcon />
        <h2 className="title" id="offline-title">{t.you}</h2>
        <p className="quiet" id="offline-say">{left > 0 ? <>{arranging ? t.safe : t.seat} <span className="gold-text" aria-hidden>{clockText(left)}</span></> : t.late}</p>
        <p className="gold-text trying">{t.trying}<span aria-hidden><i /><i /><i /></span></p>
        <div className="buttons"><Button onClick={onLeave}>{t.leave}</Button><Button look="gold" onClick={onRetry}>{t.now}</Button></div>
      </div>
    </div>
  );
}

/** Players left once this seat stops counting. */
const staying = (view: TableView) => view.seats.filter((s) => !s.gone || s.bot).length;

/** PixelLeft: the host chooses what happens to an empty seat. */
export function SomeoneLeft({ view, seat, onChoose }: { view: TableView; seat: SeatView; onChoose(choice: HostChoice): void }) {
  const wide = useWide(), count = staying(view);
  const options: { choice: HostChoice; name: string; say: string; go: string }[] = [
    // One player cannot play on.
    ...(count >= 2 ? [{ choice: 'play-on' as const, name: t.playOn(count), say: t.playOnSay(seat.name), go: t.playOn(count) }] : []),
    { choice: 'computer', name: t.computer, say: t.computerSay(seat.name), go: t.computerGo },
    { choice: 'end-match', name: t.end, say: t.endSay, go: t.endGo },
  ];
  const [picked, setPicked] = useState(0);
  const now = options[Math.min(picked, options.length - 1)]!;
  return (
    <main className="page left">
      <div className="column">
        <header><span className="rim grey"><FaceImg face={seat.face} size={wide ? 4 : 3} gone /></span>
          <div><h1>{t.left(seat.name)}</h1><p className="quiet">{wide ? t.choose(view.round + 1) : t.chooseShort}</p></div></header>
        <fieldset className="left-options">
          <legend className="unseen">{t.left(seat.name)}</legend>
          {options.map(({ choice, name, say }, i) => (
            <label key={choice}>
              <input type="radio" name="left" checked={now.choice === choice} onChange={() => setPicked(i)} />
              <span className="mark" aria-hidden />
              <span>{name}<span className="quiet">{say}</span></span>
            </label>
          ))}
        </fieldset>
        <Button look="gold" height={60} onClick={() => onChoose(now.choice)}>{now.go}</Button>
      </div>
    </main>
  );
}
