import { useCallback, useEffect, useState } from 'react';
import type { ClientMessage, ErrorCode, TableView } from '@scoop/protocol';
import { SOLO_CLOCK } from '@scoop/rules';
import type { ArrangeProps, MatchEndProps, ShowdownProps, SoloProps, StandingsProps } from '../contracts.ts';
import { text } from '../text/index.ts';
import { Button, Page } from '../ui/index.ts';
import { othersAfter, screenFor, seatToDecide } from './flow.ts';
import { Invite } from './Join.tsx';
import { Lobby } from './Lobby.tsx';
import { ErrorPage, MessagePage, Notice, SoloOnly } from './Notices.tsx';
import { lastTable, rememberTable, usePlayer, type Player } from './player.ts';
import { useNet } from './plugs.ts';
import { PointsDialog } from './Points.tsx';
import { go } from './router.ts';
import { Offline, SignalNews, SomeoneLeft } from './Signal.tsx';
import { useTable } from './useTable.ts';

/* ------------------------------------------------------------------------------------------------
 * PLUG IN: five screens made by other sessions. Delete a stand-in and import the real one:
 *   ArrangeScreen    src/table/ArrangeScreen.tsx
 *   ShowdownScreen   src/show/ShowdownScreen.tsx
 *   StandingsScreen  src/show/StandingsScreen.tsx
 *   MatchEndScreen   src/show/MatchEndScreen.tsx
 *   SoloGame         src/solo/SoloGame.tsx
 * The props below are already worked out from the table.
 * ---------------------------------------------------------------------------------------------- */
function ArrangeScreen(p: ArrangeProps) {
  const all = () => p.onSet([[...p.dealt.slice(0, 13)]]);
  return (
    <StandIn name="ArrangeScreen" lines={[p.heading, `${p.me.name} ${p.me.total}`, `Cards: ${p.dealt.join(' ')}`, ...p.others.map((o) => `${o.name}: ${o.placed} placed${o.set ? ', set' : ''}${o.connected ? '' : ', away'}`)]}>
      {p.isSet ? <Button onClick={p.onEdit}>Edit hand</Button> : <Button look="gold" onClick={all}>Set hand</Button>}
      <Button onClick={p.onPointsGuide}>Points guide</Button>
    </StandIn>
  );
}
function ShowdownScreen(p: ShowdownProps) {
  return <StandIn name="ShowdownScreen" lines={p.showdown.seats.map((s, i) => `Seat ${s}: ${p.showdown.result.players[i]!.points}`)}><Button look="gold" onClick={p.onDone}>Done watching</Button></StandIn>;
}
function StandingsScreen(p: StandingsProps) {
  return <StandIn name="StandingsScreen" lines={[`Round ${p.round} of ${p.rounds}`, ...p.seats.map((s) => `${s.name} ${s.total}${s.ready ? ', ready' : ''}`)]}><Button look="gold" onClick={p.onNext}>Next round</Button></StandIn>;
}
function MatchEndScreen(p: MatchEndProps) {
  return <StandIn name="MatchEndScreen" lines={p.seats.map((s) => `${s.name} ${s.total}`)}><Button onClick={p.onHome}>Home</Button>{p.onPlayAgain && <Button look="gold" onClick={p.onPlayAgain}>Play again</Button>}</StandIn>;
}
function SoloGame(p: SoloProps) {
  return <StandIn name="SoloGame" lines={[`Mode: ${p.mode}`, `Clock: ${SOLO_CLOCK[p.mode]} s`]}><Button onClick={p.onHome}>Home</Button><Button onClick={p.onPointsGuide}>Points guide</Button></StandIn>;
}
function StandIn({ name, lines, children }: { name: string; lines: string[]; children: React.ReactNode }) {
  return <Page className="message"><div className="column"><h1>{name}</h1><p className="quiet">Stand-in. Made by another session.</p>{lines.map((l) => <p key={l}>{l}</p>)}<div className="buttons">{children}</div></div></Page>;
}
/* ---------------------------------------------------------------------------- end of stand-ins -- */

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
  const [seated, setSeated] = useState(() => lastTable() === code && !!me.name);
  if (!net.online) return <SoloOnly code={code} />;
  if (seated) return <SeatedTable code={code} me={me} onLost={() => setSeated(false)} />;
  return <Invite code={code} onSit={() => { rememberTable(code); setSeated(true); }} />;
}

/** Errors that end it. The other two are about one message, and the table goes on. */
const passing = (error: ErrorCode) => error === 'bad-message' || error === 'not-allowed';

function SeatedTable({ code, me, onLost }: { code: string; me: Player; onLost(): void }) {
  const table = useTable(useNet(), code, me);
  const { view, error, link } = table;
  const leave = () => {
    table.send({ type: 'leave' });
    rememberTable(null);
    go('#/');
  };
  // The seat is no longer ours, so a second visit should ask again instead of failing the same way.
  const refused = error === 'no-table' || error === 'full' || error === 'started';
  useEffect(() => { if (refused) rememberTable(null); }, [refused]);

  if (error && !passing(error)) return <ErrorPage why={error} onAgain={refused ? onLost : table.retry} />;
  if (link === 'closed') return <ErrorPage why="closed" onAgain={table.retry} />;
  if (!view && link === 'lost') return <ErrorPage why="unreachable" onAgain={table.retry} />;
  if (!view) return <MessagePage title={text.menus.game.sittingDown} say={text.menus.join.table(code)}><Button onClick={leave}>{text.signal.leave}</Button></MessagePage>;
  return (
    <>
      <div className="fill" inert={table.heldUntil !== null}><LiveTable view={view} clockOffset={table.clockOffset} send={table.send} onLeave={leave} /></div>
      {error && link === 'open' && <Passing key={error} error={error} />}
      {table.heldUntil !== null && <Offline heldUntil={table.heldUntil} arranging={view.phase === 'arranging'} onLeave={leave} onRetry={table.retry} />}
    </>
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
  const { round, you, seats, settings, hand, showdown } = view;
  // Coming back between rounds goes to the standings, not through the showdown again.
  const [watched, setWatched] = useState(() => (view.phase === 'standings' || view.phase === 'finished' ? round : 0));
  const [wantsNext, setWantsNext] = useState(false);
  const [decided, setDecided] = useState<number[]>([]);
  const [points, setPoints] = useState(false);
  const { phase } = view;
  if ((phase === 'waiting' || phase === 'arranging') && (watched || wantsNext)) { setWatched(0); setWantsNext(false); }

  // Tapped Next while others still watch the showdown: it counts once the server gets to the standings.
  useEffect(() => { if (wantsNext && phase === 'standings') send({ type: 'next', round }); }, [wantsNext, phase, round, send]);
  const local = (time: number | null) => (time === null ? null : time + clockOffset);
  const openPoints = useCallback(() => setPoints(true), []);

  const screen = () => {
    const shown = screenFor(view, watched === round);
    const empty = shown === 'standings' ? seatToDecide(view, decided) : null;
    if (empty && you === view.host) return <SomeoneLeft key={empty.seat} view={view} seat={empty} onChoose={(choice) => { setDecided([...decided, empty.seat]); send({ type: 'choose', seat: empty.seat, choice }); }} />;
    switch (shown) {
      case 'lobby': return <Lobby view={view} onSend={send} onLeave={onLeave} />;
      case 'sit-out': return <MessagePage title={text.menus.game.sitOut} say={text.menus.game.sitOutSay}><Button onClick={onLeave}>{text.signal.leave}</Button></MessagePage>;
      case 'arrange': {
        const me = seats.find((s) => s.seat === you)!;
        return (
          <ArrangeScreen
            dealId={`${view.code}-${round}-${hand!.dealt.join('')}`} dealt={hand!.dealt} boards={[hand!.spots]}
            deadline={local(view.deadline) ?? Date.now() + settings.clock * 1000} clock={settings.clock} isSet={me.set}
            me={{ name: me.name, face: me.face, total: me.total }} others={othersAfter(view)} heading={text.menus.game.round(round, settings.rounds)}
            onArrange={([spots]) => send({ type: 'arrange', round, spots: spots! })} onSet={([spots]) => send({ type: 'set', round, spots: spots! })}
            onEdit={() => send({ type: 'edit', round })} onPointsGuide={openPoints}
          />
        );
      }
      case 'showdown': return <ShowdownScreen showdown={showdown!} seats={seats} you={you} onDone={() => { setWatched(round); if (phase === 'showdown') send({ type: 'next', round }); }} />;
      case 'standings': return showdown && <StandingsScreen showdown={showdown} seats={seats} you={you} round={round} rounds={settings.rounds} deadline={phase === 'standings' ? local(view.deadline) : null} onNext={() => setWantsNext(true)} />;
      case 'match-end': return <MatchEndScreen seats={seats} you={you} onPlayAgain={you === view.host ? () => send({ type: 'start' }) : undefined} onHome={onLeave} />;
    }
  };
  const waitingOnHost = you !== view.host ? seatToDecide(view, []) : null, host = seats.find((s) => s.seat === view.host);
  return (
    <>
      {screen()}
      {/* The arranging screen shows who is away in its own seats. */}
      <SignalNews view={view} clockOffset={clockOffset} quiet={phase === 'arranging'} />
      {waitingOnHost && host && watched === round && <div className="news" role="status"><p><span className="warn">{text.signal.left(waitingOnHost.name)}</span> <span className="quiet">{text.signal.others(host.name)}</span></p></div>}
      {points && <PointsDialog onClose={() => setPoints(false)} />}
    </>
  );
}
