import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import type { ClientMessage, ErrorCode, TableView } from '@scoop/protocol';
import { FANTASY_TURNS, openForm, type Cards } from '@scoop/rules';
import { playMusic } from '../kit/music.ts';
import { MatchEndScreen } from '../show/MatchEndScreen.tsx';
import { ShowdownScreen } from '../show/ShowdownScreen.tsx';
import { StandingsScreen } from '../show/StandingsScreen.tsx';
import { cardsFor, giveUpHand, onSolo, readRun } from '../solo/records.ts';
import { SoloGame } from '../solo/SoloGame.tsx';
import { inFantasy, isOpen, lengthOf, unitOf, type Mode } from '../solo/run.ts';
import { ArrangeScreen } from '../table/ArrangeScreen.tsx';
import { text } from '../text/index.ts';
import { Button, Dialog, useLanding } from '../ui/index.ts';
import { isIn, isStopped, othersAfter, screenFor } from './flow.ts';
import { Clock, GameMenu, MenuKey } from './GameMenu.tsx';
import { Invite } from './Join.tsx';
import { Lobby } from './Lobby.tsx';
import { ErrorPage, MessagePage, Notice, SoloOnly } from './Notices.tsx';
import { forgetTable, hasSeatAt, rememberTable, usePlayer, type Player } from './player.ts';
import { useNet } from './net.ts';
import { go, setGuard } from './router.ts';
import { AwayBar, Offline, SignalNews, Stopped, Watching } from './Signal.tsx';
import { Overtaken } from '../sync/Overtaken.tsx';
import { countTable } from '../xp/store.ts';
import { matchEarned, roundEarned } from '../xp/xp.ts';
import { useTable } from './useTable.ts';

/** From the deal to the last result. It plays on between hands. */
const useMusic = (playing: boolean) => useEffect(() => (playing ? playMusic() : undefined), [playing]);

export function Solo({ mode, cards: asked }: { mode: Mode; cards: Cards | null }) {
  const [cards] = useState(() => (isOpen(mode) ? null : asked) ?? cardsFor(mode)), game = { mode, cards };
  const [menu, setMenu] = useState(false);
  const [caught, setCaught] = useState(0);
  useMusic(true);
  const run = useSyncExternalStore(onSolo, () => readRun(game)), home = () => go('#/');
  return (
    <>
      <div className="fill"><SoloGame key={caught} mode={mode} cards={cards} onHome={home} onMenu={() => setMenu(true)} /></div>
      <Overtaken game={game} onCatchUp={() => setCaught(caught + 1)} />
      {menu && run && (
        <GameMenu
          heading={`${text.menus.alone[isOpen(mode) ? 'openFace' : mode as Exclude<Mode, 'open' | 'opensleeve'>]}. ${text.solo.heading[unitOf(mode)](Math.max(1, run.done.length + (run.deal ? 1 : 0)), lengthOf(mode))}`} deadline={null}
          leave={text.menus.game.home} leaveSay={text.menus.game.soloKept} onLeave={home}
          onGiveUp={isOpen(mode) && run.deal && !inFantasy(run) ? () => { giveUpHand(game, run.deal!.id); setMenu(false); } : undefined} onClose={() => setMenu(false)}
        />
      )}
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
  useEffect(() => { if (view) countTable(view); }, [view]);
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
      <div className="fill" inert={table.heldUntil !== null}><LiveTable view={view} clockOffset={table.clockOffset} send={table.send} onLeave={() => leave()} onAskLeave={() => setWanted('#/')} /></div>
      {error && link === 'open' && <Passing key={error} error={error} />}
      {table.heldUntil !== null && <Offline heldUntil={table.heldUntil} arranging={view.phase === 'arranging' && !!view.hand} onLeave={() => leave()} onRetry={table.retry} />}
      {wanted !== null && <LeaveDialog view={view} clockOffset={table.clockOffset} onStay={() => setWanted(null)} onLeave={() => leave(wanted)} />}
    </>
  );
}

function LeaveDialog({ view, clockOffset, onStay, onLeave }: { view: TableView; clockOffset: number; onStay(): void; onLeave(): void }) {
  const t = text.menus.leave, me = view.seats.find((s) => s.seat === view.you), others = othersAfter(view).filter(isIn).length;
  const say = view.phase === 'waiting' ? t.waiting : isStopped(view) ? t.stopped : me && isIn(me) && others < 2 ? t.lastTwo : t.playing;
  return (
    <Dialog label={t.title} onClose={onStay}>
      {view.hand && view.deadline !== null && <Clock deadline={view.deadline + clockOffset} />}
      <h2 className="title">{t.title}</h2>
      <p className="quiet">{say}</p>
      <div className="buttons"><Button onClick={onLeave}>{t.go}</Button><Button look="gold" data-first onClick={onStay}>{t.stay}</Button></div>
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
export function LiveTable({ view, clockOffset, send, onLeave, onAskLeave = onLeave }: { view: TableView; clockOffset: number; send(message: ClientMessage): void; onLeave(): void; onAskLeave?(): void }) {
  const { round, you, seats, settings, hand, showdown, phase } = view;
  // Coming back between rounds goes to the standings, not through the showdown again.
  const [watched, setWatched] = useState(() => (phase === 'standings' || phase === 'finished' ? round : 0));
  const [wantsNext, setWantsNext] = useState(false);
  const [menu, setMenu] = useState(false);
  if ((phase === 'waiting' || phase === 'arranging') && (watched || wantsNext)) { setWatched(0); setWantsNext(false); }

  // The standings open here as soon as you have watched. A tap on Next before the server gets there is held until it does.
  useEffect(() => { if (wantsNext && phase === 'standings') send({ type: 'next', round }); }, [wantsNext, phase, round, send]);
  const local = (time: number | null) => (time === null ? null : time + clockOffset);
  const me = seats.find((s) => s.seat === you)!, shown = screenFor(view, watched === round);
  useMusic(shown !== 'lobby' && shown !== 'stopped');
  const landing = useLanding(`${shown} ${me.returning}`);
  const back = () => send({ type: 'back' });
  // The end of the match, being the only one left and losing your own signal are said on the screen below, with their own way out.
  if (menu && (shown === 'stopped' || shown === 'lobby' || shown === 'match-end' || !me.connected)) setMenu(false);
  // The way out asks only when there is something to lose.
  const leaveFromMenu = () => { setMenu(false); (isIn(me) && phase !== 'finished' && !isStopped(view) ? onAskLeave : onLeave)(); };

  const turn = hand?.open && { turn: hand.open.turn };
  /** A clock that is yours to beat. */
  const mine = !view.open || view.open.turn === you || (view.open.turn === null && !!me.fantasy && !me.set);

  const screen = () => {
    switch (shown) {
      case 'lobby': return <Lobby view={view} onSend={send} onLeave={onLeave} />;
      case 'watching': return <Watching view={view} onBack={back} onLeave={onLeave} />;
      case 'arrange':
        return (
          <ArrangeScreen
            // The cards tell one match's round 3 from the next one's.
            dealId={view.open ? `${view.code}-open-${view.open.deal}` : `${view.code}-${round}-${hand!.dealt.join('')}`} dealt={hand!.dealt} boards={[hand!.spots]}
            open={hand!.open && view.open && { ...hand!.open, fantasy: !!me.fantasy, gaveUp: me.gaveUp, round: { ...view.open, you } }}
            // Fantasyland has no clock of its own while the others take their turns.
            deadline={view.open && me.fantasy && view.open.turn !== null ? null : local(view.deadline) ?? Date.now() + settings.clock * 1000}
            clock={!view.open ? settings.clock : settings.turn * (view.open.turn === null ? FANTASY_TURNS : 1)} isSet={me.set || (!!view.open && !me.fantasy && view.open.turn !== you)}
            me={{ name: me.name, face: me.face, total: me.total }} others={othersAfter(view).map((s) => ({ ...s, heldUntil: local(s.heldUntil) }))}
            heading={text.menus.game.round(round, settings.rounds)} short={{ heading: text.menus.game.roundShort(round, settings.rounds), longest: text.menus.game.roundShort(settings.rounds, settings.rounds).length }}
            onArrange={([spots]) => send({ type: 'arrange', round, spots: spots!, ...turn })} onSet={([spots]) => send({ type: 'set', round, spots: spots!, ...turn })}
            onEdit={() => send({ type: 'edit', round })} onMenu={() => setMenu(true)}
          />
        );
      case 'showdown': return <ShowdownScreen showdown={showdown!} seats={seats} you={you} onDone={() => { setWatched(round); if (phase === 'showdown') send({ type: 'next', round }); }} />;
      case 'standings': return showdown && <StandingsScreen showdown={showdown} seats={seats} you={you} round={round} rounds={settings.rounds} deadline={phase === 'standings' ? local(view.deadline) : null} earned={roundEarned(view)} onNext={() => setWantsNext(true)} />;
      case 'stopped': return <Stopped view={view} onEnd={() => send({ type: 'end' })} onBack={back} onLeave={onLeave} />;
      case 'match-end': return <MatchEndScreen seats={seats} you={you} facts={view.facts ?? null} earned={matchEarned(view)} late={roundEarned(view)} onPlayAgain={you === view.host ? () => send({ type: 'start' }) : undefined} onHome={onLeave} />;
    }
  };
  return (
    <div className="live">
      <div className="live-screen" ref={landing as RefObject<HTMLDivElement | null>} tabIndex={-1}>{screen()}</div>
      {/* Watching and the waiting room have their own buttons. The standings say the words themselves. */}
      {shown !== 'watching' && shown !== 'lobby' && shown !== 'stopped' && <AwayBar seat={me} words={shown !== 'standings'} onBack={back} />}
      {(shown === 'showdown' || shown === 'standings' || shown === 'watching') && <MenuKey onOpen={() => setMenu(true)} />}
      {/* These say who is away by themselves. */}
      <SignalNews view={view} clockOffset={clockOffset} silent={shown === 'arrange' || shown === 'stopped'} />
      <NewDeal view={view} />
      {shown === 'standings' && !!showdown?.fantasy?.length && <Fantasyland key={round} names={showdown.fantasy.map((n) => (n === you ? text.common.you : seats.find((s) => s.seat === n)?.name ?? ''))} />}
      {menu && <GameMenu heading={text.menus.game.round(round, settings.rounds)} deadline={phase === 'arranging' && (!hand || !mine) ? null : local(view.deadline)} leave={text.menus.game.leave} onLeave={leaveFromMenu} onGiveUp={hand?.open && !me.away && !me.set && !me.fantasy ? () => { send({ type: 'give-up', round }); setMenu(false); } : undefined} onClose={() => setMenu(false)} />}
    </div>
  );
}

/** Open face, over the standings: who plays the next hand in Fantasyland. */
function Fantasyland({ names }: { names: string[] }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    // After the points, which it would tell too early.
    const timers = [setTimeout(() => setShown(true), 2500), setTimeout(() => setShown(false), 9000)];
    return () => timers.forEach(clearTimeout);
  }, []);
  return <div className="news" role="status">{shown && <p>{text.open.toFantasy(names.join(', '))}</p>}</div>;
}

/**
 * What is different about a new deal.
 *  - New cards in the middle of a round: it was cut short, and someone was already on their way back, so the next one started at once.
 *  - More or fewer cards than last time, because the number of players changed.
 */
function NewDeal({ view: { phase, round, hand, seats, open } }: { view: TableView }) {
  // In open face the cards come in turns, and what can change is how many at a time.
  const t = text.menus.game, players = seats.filter((s) => (open ? s.board : !s.away)).length;
  const deal = phase === 'arranging' && hand ? (open ? `open ${open.deal}` : hand.dealt.join('')) : null, each = open ? (openForm(players) === 'pineapple' ? -3 : -1) : hand?.dealt.length ?? 0;
  const last = useRef<{ round: number; deal: string | null; each: number } | null>(deal ? { round, deal, each } : null);
  const [says, setSays] = useState('');
  useEffect(() => {
    const was = last.current;
    if (phase === 'waiting' || phase === 'finished') last.current = null; // the next match starts afresh
    if (!deal) { if (last.current) last.current.deal = null; return; }
    last.current = { round, deal, each };
    if (!was || was.deal === deal) return;
    const news = [was.deal && was.round === round && t.calledOff, was.each !== each && (open ? text.open.formNow[openForm(players)] : t.cardsNow(each, players))].filter(Boolean).join(' ');
    if (!news) return;
    setSays(news);
    const timer = setTimeout(() => setSays(''), 4000);
    return () => { clearTimeout(timer); setSays(''); };
  }, [deal, phase]);
  return <div className="news" role="status">{says && <p>{says}</p>}</div>;
}
