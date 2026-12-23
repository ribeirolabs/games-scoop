import { useEffect, useState } from 'react';
import type { ClientMessage, ErrorCode, TableView } from '@scoop/protocol';
import { SOLO_CLOCK } from '@scoop/rules';
import type { SoloProps } from '../contracts.ts';
import { MatchEndScreen } from '../show/MatchEndScreen.tsx';
import { ShowdownScreen } from '../show/ShowdownScreen.tsx';
import { isPaused } from '../show/standings/words.ts';
import { StandingsScreen } from '../show/StandingsScreen.tsx';
import { ArrangeScreen } from '../table/ArrangeScreen.tsx';
import { text } from '../text/index.ts';
import { Button, Dialog, Page } from '../ui/index.ts';
import { othersAfter, screenFor } from './flow.ts';
import { Invite } from './Join.tsx';
import { Lobby } from './Lobby.tsx';
import { ErrorPage, MessagePage, Notice, SoloOnly } from './Notices.tsx';
import { forgetTable, hasSeatAt, rememberTable, usePlayer, type Player } from './player.ts';
import { useNet } from './plugs.ts';
import { PointsDialog } from './Points.tsx';
import { go, setGuard } from './router.ts';
import { AwayBar, Offline, SignalNews, Watching } from './Signal.tsx';
import { useTable } from './useTable.ts';

/* ------------------------------------------------------------------------------------------------
 * PLUG IN: src/solo/SoloGame.tsx, made by another session. Delete this stand-in and import the real one.
 * ---------------------------------------------------------------------------------------------- */
function SoloGame(p: SoloProps) {
  return <StandIn name="SoloGame" lines={[`Mode: ${p.mode}`, `Clock: ${SOLO_CLOCK[p.mode]} s`]}><Button onClick={p.onHome}>Home</Button><Button onClick={p.onPointsGuide}>Points guide</Button></StandIn>;
}
function StandIn({ name, lines, children }: { name: string; lines: string[]; children: React.ReactNode }) {
  return <Page className="message"><div className="column"><h1>{name}</h1><p className="quiet">Stand-in. Made by another session.</p>{lines.map((l) => <p key={l}>{l}</p>)}<div className="buttons">{children}</div></div></Page>;
}
/* ---------------------------------------------------------------------------- end of the stand-in -- */

export function Solo({ mode }: { mode: 'one' | 'two' }) {
  const [points, setPoints] = useState(false);
  return (
    <>
      <div className="fill"><SoloGame mode={mode} onHome={() => go('#/')} onPointsGuide={() => setPoints(true)} /></div>
      {points && <PointsDialog onClose={() => setPoints(false)} />}
    </>
  );
}

/** #/t/CODE. Sits you down, asking who you are unless this device already has a seat there. */
export function TableRoute({ code }: { code: string }) {
  const net = useNet(), me = usePlayer();
  const [seated, setSeated] = useState(() => hasSeatAt(code) && !!me.name);
  if (!net.online) return <SoloOnly code={code} />;
  if (seated) return <SeatedTable code={code} me={me} onLost={() => setSeated(false)} />;
  return <Invite code={code} onSit={() => { rememberTable(code); setSeated(true); }} />;
}

/** Errors that end it. The other two are about one message, and the table goes on. */
const passing = (error: ErrorCode) => error === 'bad-message' || error === 'not-allowed';

function SeatedTable({ code, me, onLost }: { code: string; me: Player; onLost(): void }) {
  const table = useTable(useNet(), code, me);
  const { view, error, link } = table;
  const [leaving, setLeaving] = useState(false);
  const [wanted, setWanted] = useState<string | null>(null);
  const leave = (to = '#/') => {
    setLeaving(true);
    setGuard(null);
    table.send({ type: 'leave' });
    // In the middle of a match the seat stays yours, away, and the same link brings you back.
    if (!view || view.phase === 'waiting' || view.phase === 'finished') forgetTable(code);
    go(to);
  };
  // The seat is no longer ours, so a second visit should ask again instead of failing the same way.
  const refused = error === 'no-table' || error === 'full' || error === 'started';
  useEffect(() => { if (refused) forgetTable(code); }, [refused, code]);

  // Going anywhere else in the app gives up your place, so it asks. After the last round there is nothing left to give up.
  const sitting = !!view && !leaving && link !== 'closed' && (!error || passing(error)), over = view?.phase === 'finished';
  useEffect(() => {
    if (!sitting) return;
    setGuard((to) => (over ? leave(to) : setWanted(to)));
    return () => setGuard(null);
  });

  if (leaving) return null;
  if (error && !passing(error)) return <ErrorPage why={error} onAgain={refused ? onLost : table.retry} />;
  if (link === 'closed') return <ErrorPage why="elsewhere" onAgain={table.retry} />;
  if (!view && link === 'lost') return <ErrorPage why="no-signal" onAgain={table.retry} />;
  if (!view) return <MessagePage title={text.menus.game.sittingDown} say={text.menus.join.table(code)}><Button onClick={() => leave()}>{text.signal.leave}</Button></MessagePage>;
  return (
    <>
      <div className="fill" inert={table.heldUntil !== null}><LiveTable view={view} clockOffset={table.clockOffset} send={table.send} onLeave={() => leave()} /></div>
      {error && link === 'open' && <Passing key={error} error={error} />}
      {table.heldUntil !== null && <Offline heldUntil={table.heldUntil} arranging={view.phase === 'arranging' && !!view.hand} onLeave={() => leave()} onRetry={table.retry} />}
      {wanted !== null && <LeaveDialog playing={view.phase !== 'waiting'} onStay={() => setWanted(null)} onLeave={() => leave(wanted)} />}
    </>
  );
}

function LeaveDialog({ playing, onStay, onLeave }: { playing: boolean; onStay(): void; onLeave(): void }) {
  const t = text.menus.leave;
  return (
    <Dialog label={t.title} onClose={onStay}>
      <h2 className="title">{t.title}</h2>
      <p className="quiet">{playing ? t.playing : t.waiting}</p>
      <div className="buttons"><Button onClick={onLeave}>{t.go}</Button><Button look="gold" onClick={onStay}>{t.stay}</Button></div>
    </Dialog>
  );
}

function Passing({ error }: { error: ErrorCode }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShown(false), 4000);
    return () => clearTimeout(timer);
  }, []);
  return shown ? <div className="news"><Notice {...text.signal.errors[error]} /></div> : null;
}

/** Picks the screen for the table's phase and works out its props. */
export function LiveTable({ view, clockOffset, send, onLeave }: { view: TableView; clockOffset: number; send(message: ClientMessage): void; onLeave(): void }) {
  const { round, you, seats, settings, hand, showdown, phase } = view;
  // Coming back between rounds goes to the standings, not through the showdown again.
  const [watched, setWatched] = useState(() => (phase === 'standings' || phase === 'finished' ? round : 0));
  const [wantsNext, setWantsNext] = useState(false);
  const [points, setPoints] = useState(false);
  if ((phase === 'waiting' || phase === 'arranging') && (watched || wantsNext)) { setWatched(0); setWantsNext(false); }

  // The standings open here as soon as you have watched. A tap on Next before the server gets there is held until it does.
  useEffect(() => { if (wantsNext && phase === 'standings') send({ type: 'next', round }); }, [wantsNext, phase, round, send]);
  const local = (time: number | null) => (time === null ? null : time + clockOffset);
  const me = seats.find((s) => s.seat === you)!, shown = screenFor(view, watched === round);
  const back = () => send({ type: 'back' });

  const screen = () => {
    switch (shown) {
      case 'lobby': return <Lobby view={view} onSend={send} onLeave={onLeave} />;
      case 'watching': return <Watching view={view} onBack={back} onLeave={onLeave} />;
      case 'arrange':
        return (
          <ArrangeScreen
            // The cards tell one match's round 3 from the next one's.
            dealId={`${view.code}-${round}-${hand!.dealt.join('')}`} dealt={hand!.dealt} boards={[hand!.spots]}
            deadline={local(view.deadline) ?? Date.now() + settings.clock * 1000} clock={settings.clock} isSet={me.set}
            me={{ name: me.name, face: me.face, total: me.total }} others={othersAfter(view).map((s) => ({ ...s, heldUntil: local(s.heldUntil) }))}
            heading={text.menus.game.round(round, settings.rounds)}
            onArrange={([spots]) => send({ type: 'arrange', round, spots: spots! })} onSet={([spots]) => send({ type: 'set', round, spots: spots! })}
            onEdit={() => send({ type: 'edit', round })} onPointsGuide={() => setPoints(true)}
          />
        );
      case 'showdown': return <ShowdownScreen showdown={showdown!} seats={seats} you={you} onDone={() => { setWatched(round); if (phase === 'showdown') send({ type: 'next', round }); }} />;
      case 'standings': return showdown && <StandingsScreen showdown={showdown} seats={seats} you={you} round={round} rounds={settings.rounds} deadline={phase === 'standings' ? local(view.deadline) : null} onNext={() => setWantsNext(true)} />;
      case 'match-end': return <MatchEndScreen seats={seats} you={you} onPlayAgain={you === view.host ? () => send({ type: 'start' }) : undefined} onHome={onLeave} />;
    }
  };
  return (
    <div className="live">
      <div className="live-screen">{screen()}</div>
      {/* Watching and the waiting room have their own buttons. The standings say the words themselves. */}
      {shown !== 'watching' && shown !== 'lobby' && (
        <AwayBar seat={me} words={shown !== 'standings'} canLeave={shown === 'standings' && phase === 'standings' && isPaused(seats, view.deadline)} onBack={back} onLeave={onLeave} />
      )}
      {/* The arranging screen says who is away by itself. */}
      <SignalNews view={view} clockOffset={clockOffset} silent={shown === 'arrange'} />
      {points && <PointsDialog onClose={() => setPoints(false)} />}
    </div>
  );
}
