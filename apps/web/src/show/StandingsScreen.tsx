import { type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { SeatView } from '@scoop/protocol';
import type { StandingsProps } from '../contracts.ts';
import { faceUrl, S, StageView, wake } from '../kit/index.ts';
import { systemWantsLessMotion, useSettings } from '../settings.ts';
import { signed, text } from '../text/index.ts';
import { XpCorner } from '../xp/XpLine.tsx';
import { ShareButton } from '../share/ShareButton.tsx';
import { sharedRound } from '../share/words.ts';
import { Hands } from './standings/Hands.tsx';
import { againstYou, applyPass, passes, places, standings, type Standing } from './standings/order.ts';
import './standings/standings.css';
import { StandingsScene } from './standings/StandingsScene.ts';
import { useSeats } from './standings/useSeats.ts';
import { againstLine, nameOf, noteFor, roundTitle } from './standings/words.ts';

/** Between rounds: the points land, players pass each other, then how your round went. */
export function StandingsScreen({ showdown, seats: live, you, round, rounds, deadline, earned = null, onNext }: StandingsProps) {
  const t = text.standings, id = useId();
  const seats = useSeats(live, round), less = useSettings().lessMotion || systemWantsLessMotion;
  const [doneRound, setDoneRound] = useState<number | null>(null);
  const done = doneRound === round;
  const [openRound, setOpenRound] = useState<number | null>(null), hands = done && openRound === round, handsId = useId();
  useEffect(() => {
    if (!hands) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenRound(null); };
    addEventListener('keydown', close);
    return () => removeEventListener('keydown', close);
  }, [hands]);
  const main = useRef<HTMLDivElement>(null), slot = useRef<HTMLDivElement>(null);

  // One scene for the whole round. The server sends the table again on every change, and that must not start it over.
  const scene = useMemo(() => new StandingsScene(
    standings(showdown, seats), seats, you, t.after(round, rounds),
    (unitsWide) => {
      const a = main.current?.getBoundingClientRect(), b = slot.current?.getBoundingClientRect();
      if (!a?.width || !b) return null;
      const k = unitsWide / a.width;
      return { x: (b.left - a.left) * k, y: (b.top - a.top) * k, w: b.width * k, h: b.height * k };
    },
    () => setDoneRound(round),
  ), [round]);
  useEffect(() => scene.update(seats), [scene, live]);
  useLayoutEffect(() => { if (done) scene.layout(); }, [scene, done]);

  const final = standings(showdown, seats);
  for (const at of passes(final.map((r) => r.total))) applyPass(final, at);
  const place = places(final.map((r) => r.total));
  const mine = final.find((r) => r.seat === you), points = mine?.add ?? 0;
  const title = roundTitle(mine && mine.add !== null && mine.status ? { points, status: mine.status } : null), shared = done ? sharedRound(showdown, you) : null;
  const against = againstYou(showdown, you, showdown.seats);

  return (
    <section className="st safe" data-less={less || undefined} aria-labelledby={id}>
      <div className="st-main" ref={main}>
        <div aria-hidden="true"><StageView scene={scene} label={t.after(round, rounds)} /></div>
        <h2 id={id} className="st-aloud">{t.after(round, rounds)}</h2>
        <StandingsTable rows={final} places={place} seats={seats} you={you} caption={t.after(round, rounds)} />
        {done && (
          <div className="st-details" inert={hands}>
            <div className="st-head">
              <p className="st-round">{t.roundOf(round, rounds)}</p>
              <h3 className="st-title">{title}</h3>
              <p className={`st-points ${tone(points)}`}>{signed(points)}</p>
              {shared && <ShareButton what={shared} className="st-button st-share" />}
              <XpCorner earned={[earned]} />
            </div>
            <ul className="st-pairs" aria-label={t.aloud.againstYou}>
              {against.map((a, i) => {
                const s = seats.find((x) => x.seat === a.seat);
                return (
                  <li key={a.seat} className="st-panel" style={{ animationDelay: `${120 + i * 85}ms` }}>
                    {s && <img src={faceUrl(s.face)} alt="" />}
                    <div>
                      <p className="st-name">{s ? nameOf(s, you) : t.away}</p>
                      <p className="st-line">{againstLine(a)}</p>
                    </div>
                    <p className={`st-sum ${tone(a.total)}`}>{signed(a.total)}</p>
                  </li>
                );
              })}
            </ul>
            <div className="st-table">
              <p className="st-after" aria-hidden="true"><span>{t.after(round, rounds)}</span><span>{t.total}</span></p>
              <div className="st-slot" ref={slot} />
            </div>
          </div>
        )}
        {hands && <Hands id={handsId} showdown={showdown} seats={seats} you={you} />}
        <p className="st-aloud" role="status">{done && mine ? t.aloud.summary(title, signed(points), place[final.indexOf(mine)]!, signed(mine.total)) : ''}</p>
      </div>
      <Footer key={round} done={done} seats={seats} you={you} deadline={deadline} label={round < rounds ? t.next(round + 1) : t.toPodium} onNext={onNext}>
        <button className="st-button st-see" aria-expanded={hands} aria-controls={hands ? handsId : undefined} onClick={() => { wake(); S.pick(); setOpenRound(hands ? null : round); }}>{hands ? t.closeHands : t.seeHands}</button>
      </Footer>
    </section>
  );
}

const tone = (n: number): string => (n < 0 ? 'st-bad' : n > 0 ? 'st-good' : 'st-none');

function Footer({ done, seats, you, deadline, label, onNext, children }: { done: boolean; seats: SeatView[]; you: number; deadline: number | null; label: string; onNext(): void; children: ReactNode }) {
  const t = text.standings;
  const me = seats.find((s) => s.seat === you), ready = !!me?.ready;
  // The server says when you are ready. Until it answers, show the tap; if it never does, give the button back.
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => setSent(false), 3000);
    return () => clearTimeout(timer);
  }, [sent]);
  const left = useSecondsLeft(done ? deadline : null);
  const slow = seats.filter((s) => s.seat !== you && !s.ready && !s.away);
  const pressed = ready || sent;
  const who = slow.length === 1 ? t.waitingFor(slow[0]!.name) : slow.length ? t.waitingForMany(slow.length) : pressed ? t.everyoneReady : t.waitingForYou;
  if (!done) return <footer className="st-foot"><p className="st-hold">{t.hold}</p></footer>;
  // Coming back is the Menus part's button. Here there is nothing to press.
  const idle = me?.away ? (me.returning ? t.youAreReturning : t.youAreAway) : null;
  if (idle) return <footer className="st-foot st-round-foot"><p className="st-wait" role="status">{idle}</p><div className="st-buttons">{children}</div></footer>;
  return (
    <footer className="st-foot st-round-foot">
      <p className="st-wait">
        <span>{who}</span>
        {left !== null && <span className={left <= 5 ? 'st-bad' : ''}><span className="st-aloud">{t.aloud.timeLeft} </span>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>}
      </p>
      <div className="st-buttons">
        {children}
        <button className="st-button st-go" disabled={pressed} onClick={() => { wake(); S.drop(); setSent(true); onNext(); }}>{pressed ? t.youAreReady : label}</button>
      </div>
    </footer>
  );
}

function useSecondsLeft(deadline: number | null): number | null {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (deadline === null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [deadline]);
  return deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
}

/** The same standings as real text, for screen readers. */
function StandingsTable({ rows, places, seats, you, caption }: { rows: Standing[]; places: number[]; seats: SeatView[]; you: number; caption: string }) {
  const t = text.standings;
  return (
    <table className="st-aloud">
      <caption>{caption}</caption>
      <thead><tr>{[t.aloud.place, t.aloud.player, t.aloud.round, t.total, t.aloud.note].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.seat}>
            <td>{places[i]}</td><th scope="row">{nameOf(r, you)}</th>
            <td>{r.add === null ? '' : r.status === 'sat-out' ? t.satOut : signed(r.add)}</td><td>{signed(r.total)}</td>
            <td>{noteFor(seats.find((s) => s.seat === r.seat)!, true)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
