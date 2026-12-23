import { useState, type ReactNode } from 'react';
import type { ErrorCode, SeatView, TableView } from '@scoop/protocol';
import { DEFAULT_SETTINGS, settle } from '@scoop/rules';
import { parseCards } from 'poker-hands';
import { App } from '../App.tsx';
import { LiveTable, TableRoute } from '../screens/Game.tsx';
import { ErrorPage } from '../screens/Notices.tsx';
import { NetContext, RecordsContext, type SoloRecords } from '../screens/plugs.ts';
import { PointsDialog } from '../screens/Points.tsx';
import { useHash } from '../screens/router.ts';
import { LostLine, LostSeat, Offline } from '../screens/Signal.tsx';
import { WhoDialog, WhoPage } from '../screens/Who.tsx';
import { makeFakeNet, seat } from './fakeNet.ts';

const net = makeFakeNet();
const records: SoloRecords = { bestHand: 18, bestRun: 84, bestRound: 27, lastRun: 19 };
const readRecords = () => records;
const noServer = { ...net, online: false };

const lobby = (more: Partial<TableView> = {}): TableView => ({
  code: 'K7Q2', phase: 'waiting', settings: DEFAULT_SETTINGS, round: 0, you: 0, host: 0, deadline: null, hand: null, showdown: null,
  seats: [seat(0, 'Igor', 'you', { ready: true }), seat(1, 'Bia', 'bia', { ready: true }), seat(2, 'Marina', 'marina')], ...more,
});
const all = (more: Partial<SeatView>[] = []) => [seat(0, 'Igor', 'you', { ready: true, total: 14, ...more[0] }), seat(1, 'Bia', 'bia', { ready: true, total: -5, ...more[1] }), seat(2, 'Marina', 'marina', { ready: true, total: 22, ...more[2] }), seat(3, 'Teo', 'teo', { ready: true, total: -31, ...more[3] })];
const dealt = parseCards('Qs Qd 4c 9d 8c 7s 6d 5c Ah Jh 8h 6h 3h');
const between = (more: Partial<TableView>): TableView => lobby({ phase: 'standings', round: 4, seats: all(), showdown: { seats: [0, 1, 2, 3], rows: [null, null, null, null], result: settle(Array(4).fill({ status: 'sat-out' })), before: [14, -5, 22, -31] }, ...more });
const arranging = lobby({ phase: 'arranging', round: 4, seats: all([{}, { set: true, placed: 13 }, { placed: 8 }]), hand: { dealt, spots: Array(13).fill(null) }, deadline: Date.now() + 72_000 });
const gone = { gone: true, connected: false, ready: false };
const live = (view: TableView) => () => <LiveTable view={view} clockOffset={0} send={(m) => console.log('send', m)} onLeave={() => console.log('leave')} />;
const away = () => Date.now() + 48_000;
const nothing = () => {};

function Lost() {
  const [until] = useState(away);
  return <><div className="fill" inert>{live(arranging)()}</div><Offline heldUntil={until} arranging onLeave={nothing} onRetry={nothing} /></>;
}
function Dropped() {
  const [until] = useState(away);
  const teo = seat(3, 'Teo', 'teo', { connected: false, heldUntil: until }), back = seat(3, 'Teo', 'teo');
  return (
    <main className="page"><div style={{ display: 'flex', flexWrap: 'wrap', gap: 32 }}>
      <LostSeat seat={teo} clockOffset={0} /><LostSeat seat={back} clockOffset={0} /><LostSeat small seat={teo} clockOffset={0} /><LostSeat small seat={back} clockOffset={0} />
      <LostLine seat={teo} clockOffset={0} /><LostLine seat={back} clockOffset={0} />
    </div></main>
  );
}
const error = (why: ErrorCode | 'unreachable' | 'closed') => () => <ErrorPage why={why} onAgain={nothing} />;

/** Every state that is hard to reach by hand. The rest is the real app on a pretend server. */
const STATES: Record<string, () => ReactNode> = {
  'home-no-server': () => <NetContext value={noServer}><App /></NetContext>,
  'link-no-server': () => <NetContext value={noServer}><TableRoute code="K7Q2" /></NetContext>,
  who: () => <WhoPage onDone={nothing} />,
  'who-change': () => <WhoDialog onClose={nothing} />,
  'lobby-host': live(lobby()),
  'lobby-host-alone': live(lobby({ seats: [seat(0, 'Igor', 'you', { ready: true })] })),
  'lobby-host-ready': live(lobby({ seats: all() })),
  'lobby-guest': live(lobby({ you: 2 })),
  'lobby-guest-ready': live(lobby({ you: 1 })),
  'lobby-three': live(lobby({ settings: { ...DEFAULT_SETTINGS, seats: 3 } })),
  'lobby-two': live(lobby({ settings: { ...DEFAULT_SETTINGS, seats: 2 }, seats: [seat(0, 'Igor', 'you', { ready: true }), seat(1, 'Bia', 'bia', { connected: false, heldUntil: Date.now() + 60_000 })] })),
  arranging: live(arranging),
  'sit-out': live({ ...arranging, hand: null }),
  standings: live(between({})),
  finished: live(between({ phase: 'finished' })),
  'friend-dropped': () => <Dropped />,
  'you-lost-signal': () => <Lost />,
  'someone-left': live(between({ seats: all([{}, {}, {}, gone]) })),
  'someone-left-two-players': live(between({ seats: all([{}, gone]).slice(0, 2) })),
  'someone-left-guest': live(between({ you: 1, seats: all([{}, {}, {}, gone]) })),
  'points-over-game': () => <>{live(arranging)()}<PointsDialog onClose={nothing} /></>,
  'no-table': error('no-table'), full: error('full'), started: error('started'), 'too-many-tries': error('too-many-tries'), 'old-version': error('old-version'),
  'bad-message': error('bad-message'), 'not-allowed': error('not-allowed'), unreachable: error('unreachable'), closed: error('closed'),
};
const PAGES: [string, string][] = [['#/', 'home'], ['#/new', 'new table, then a whole match'], ['#/join', 'join by code: K7Q2, or FULL, PLAY, DEAD, anything else'], ['#/t/K7Q2', 'invite link'], ['#/alone', 'play alone'], ['#/how', 'how to play'], ['#/points', 'points'], ['#/settings', 'settings']];

/** `#/dev/menus` lists everything. `#/dev/menus/<state>` shows one. Any other route is the app on the pretend server. */
export default function MenusDemo() {
  const hash = useHash();
  const state = /^#\/dev\/menus\/([\w-]+)/.exec(hash)?.[1], show = state ? STATES[state] : undefined;
  if (show) return <RecordsContext value={readRecords}><NetContext value={net}><div className="app" key={state}>{show()}</div></NetContext></RecordsContext>;
  if (hash.startsWith('#/dev')) {
    return (
      <main className="page" style={{ userSelect: 'text' }}>
        <h1>Menus</h1><p className="quiet">Pretend server, real screens</p>
        <ul style={{ lineHeight: 1.7 }}>{PAGES.map(([to, what]) => <li key={to}><a href={to}>{to}</a> {what}</li>)}</ul>
        <ul style={{ lineHeight: 1.7, columns: '220px' }}>{Object.keys(STATES).map((name) => <li key={name}><a href={`#/dev/menus/${name}`}>{name}</a></li>)}</ul>
      </main>
    );
  }
  return <RecordsContext value={readRecords}><NetContext value={net}><App /><Bar /></NetContext></RecordsContext>;
}

function Bar() {
  const [open, setOpen] = useState(false);
  const trick = (name: string, run: () => void) => <button key={name} type="button" onClick={run} style={{ padding: '4px 8px', background: '#451529' }}>{name}</button>;
  return (
    <div className="dev-bar" style={{ position: 'fixed', right: 0, bottom: 0, zIndex: 90, display: 'flex', flexWrap: 'wrap', gap: 4, fontSize: 16, opacity: 0.8 }}>
      {open && [
        trick('lose my signal, 8 s', () => net.tricks?.loseMySignal(8)), trick('drop a friend', () => net.tricks?.dropFriend()), trick('a friend leaves', () => net.tricks?.friendLeaves()),
        trick('next phase', () => net.tricks?.nextPhase()), trick('small error', () => net.tricks?.error('not-allowed')), trick('big error', () => net.tricks?.error('old-version')), trick('all demos', () => { location.hash = '#/dev/menus'; }),
      ]}
      {trick(open ? 'x' : 'dev', () => setOpen(!open))}
    </div>
  );
}
