import { useState, type ReactNode } from 'react';
import type { SeatView, TableView } from '@scoop/protocol';
import { DEFAULT_SETTINGS, settle, type Rows } from '@scoop/rules';
import { parseCards } from 'poker-hands';
import { App } from '../App.tsx';
import { LiveTable, TableRoute } from '../screens/Game.tsx';
import { ErrorPage, type Problem } from '../screens/Notices.tsx';
import { NetContext } from '../screens/net.ts';
import { GameMenu } from '../screens/GameMenu.tsx';
import { useHash } from '../screens/router.ts';
import { LostLine, Offline } from '../screens/Signal.tsx';
import { WhoDialog, WhoPage } from '../screens/Who.tsx';
import { makeFakeNet, seat } from './fakeNet.ts';

const net = makeFakeNet();
const noServer = { ...net, online: false };

const lobby = (more: Partial<TableView> = {}): TableView => ({
  code: 'K7Q2', phase: 'waiting', settings: DEFAULT_SETTINGS, round: 0, you: 0, host: 0, deadline: null, hand: null, showdown: null, facts: null,
  seats: [seat(0, 'Igor', 'you', { ready: true }), seat(1, 'Bia', 'bia', { ready: true }), seat(2, 'Marina', 'marina')], ...more,
});
const all = (more: Partial<SeatView>[] = []) => [seat(0, 'Igor', 'you', { ready: true, total: 14, ...more[0] }), seat(1, 'Bia', 'bia', { ready: true, total: -5, ...more[1] }), seat(2, 'Marina', 'marina', { ready: true, total: 22, ...more[2] }), seat(3, 'Teo', 'teo', { ready: true, total: -31, ...more[3] })];
const dealt = parseCards('Qs Qd 4c 9d 8c 7s 6d 5c Ah Jh 8h 6h 3h');
const boards: Rows[] = ['Qs Qd 4c|9d 8c 7s 6d 5c|Ah Jh 8h 6h 3h', 'As 9c 4s|Js Jd 5s 5d Tc|Kc Ks Kd 2s 2d', 'Ac 7h 2h|Th 9h 6s 6c 3c|Qh Qc 8s 8d 4d', 'Kh Td 5h|Jc 9s 7d 4h 3d|Ad Ts 7c 3s 2c'].map((b) => b.split('|').map(parseCards) as Rows);
const between = (more: Partial<TableView>): TableView => lobby({ phase: 'standings', round: 4, seats: all(), showdown: { seats: [0, 1, 2, 3], rows: boards, result: settle(boards.map((rows) => ({ status: 'played', rows }))), before: [14, -5, 22, -31] }, ...more });
const arranging = lobby({ phase: 'arranging', round: 4, seats: all([{}, { set: true, placed: 13 }, { placed: 8 }]), hand: { dealt, spots: Array(13).fill(null) }, deadline: Date.now() + 72_000 });
const away = { away: true, connected: false, ready: false }, meAway = { away: true, ready: false };
const live = (view: TableView) => () => <LiveTable view={view} clockOffset={0} send={(m) => console.log('send', m)} onLeave={() => console.log('leave')} />;
const soon = () => Date.now() + 48_000;
const nothing = () => {};

function Lost() {
  const [until] = useState(soon);
  return <><div className="fill" inert>{live(arranging)()}</div><Offline heldUntil={until} arranging onLeave={nothing} onRetry={nothing} /></>;
}
function Dropped() {
  const [until] = useState(soon);
  const states = [{ connected: false, heldUntil: until }, { connected: false, away: true }, { away: true, returning: true }, {}].map((more) => seat(3, 'Teo', 'teo', more));
  return (
    <main className="sheet"><div style={{ display: 'flex', flexWrap: 'wrap', gap: 32 }}>
      {states.map((s, i) => <LostLine key={i} seat={s} clockOffset={0} />)}
    </div></main>
  );
}
const error = (why: Problem | 'elsewhere') => () => <ErrorPage why={why} onAgain={nothing} />;

/** Every state that is hard to reach by hand. The rest is the real app on a pretend server. */
const STATES: Record<string, () => ReactNode> = {
  'home-no-server': () => <NetContext value={noServer}><App /></NetContext>,
  'link-no-server': () => <NetContext value={noServer}><TableRoute code="K7Q2" /></NetContext>,
  who: () => <WhoPage onDone={nothing} />,
  'who-change': () => <WhoDialog onClose={nothing} />,
  'lobby-host': live(lobby()),
  'lobby-host-alone': live(lobby({ seats: [seat(0, 'Igor', 'you', { ready: true })] })),
  'lobby-host-ready': live(lobby({ seats: all() })),
  'lobby-open': live(lobby({ settings: { ...DEFAULT_SETTINGS, open: true }, seats: all() })),
  'lobby-guest': live(lobby({ you: 2 })),
  'lobby-guest-ready': live(lobby({ you: 1 })),
  'lobby-three': live(lobby({ settings: { ...DEFAULT_SETTINGS, seats: 3 } })),
  'lobby-two': live(lobby({ settings: { ...DEFAULT_SETTINGS, seats: 2 }, seats: [seat(0, 'Igor', 'you', { ready: true }), seat(1, 'Bia', 'bia', { connected: false, heldUntil: Date.now() + 60_000 })] })),
  'lobby-away': live(lobby({ you: 2, seats: all([{}, {}, { away: true, ready: false }]) })),
  arranging: live(arranging),
  standings: live(between({})),
  finished: live(between({ phase: 'finished' })),
  'friend-dropped': () => <Dropped />,
  'you-lost-signal': () => <Lost />,
  'away-arranging': live({ ...arranging, hand: null, seats: all([meAway, { set: true, placed: 13 }, { placed: 8 }, away]) }),
  'away-arranging-returning': live({ ...arranging, hand: null, seats: all([{ ...meAway, returning: true }, { set: true, placed: 13 }, { placed: 8 }]) }),
  'away-showdown': live(between({ phase: 'showdown', seats: all([meAway]) })),
  'away-showdown-returning': live(between({ phase: 'showdown', seats: all([{ ...meAway, returning: true }]) })),
  'away-standings': live(between({ deadline: Date.now() + 25_000, seats: all([meAway]) })),
  'friend-away-standings': live(between({ deadline: Date.now() + 25_000, seats: all([{}, {}, {}, away]) })),
  stopped: live(between({ seats: all([{}, away, away, away]) })),
  'stopped-called-off': live(between({ showdown: null, seats: all([{}, away]).slice(0, 2) })),
  'stopped-and-away': live(between({ seats: all([meAway, {}, away, away]) })),
  'stopped-nobody': live(between({ seats: all([meAway, away, away, away]) })),
  'finished-at-zero': live(between({ phase: 'finished', round: 0, showdown: null, facts: { bestRound: null, mostBonus: null, mostFouls: null }, seats: all([{ total: 0 }, { ...away, total: 0 }]).slice(0, 2) })),
  'menu-open-face': () => <>{live(arranging)()}<GameMenu heading="Round 4 of 10" deadline={arranging.deadline} leave="Leave the table" onLeave={nothing} onGiveUp={nothing} onClose={nothing} /></>,
  'menu-over-game': () => <>{live(arranging)()}<GameMenu heading="Round 4 of 10" deadline={arranging.deadline} leave="Leave the table" onLeave={nothing} onClose={nothing} /></>,
  'no-table': error('no-table'), full: error('full'), started: error('started'), 'too-many-tries': error('too-many-tries'), 'old-version': error('old-version'),
  'bad-message': error('bad-message'), 'not-allowed': error('not-allowed'), 'no-signal': error('no-signal'), elsewhere: error('elsewhere'),
};
const PAGES: [string, string][] = [['#/', 'home'], ['#/new', 'new table, then a whole match'], ['#/join', 'join by code: K7Q2, or FULL, PLAY, DEAD, anything else'], ['#/t/K7Q2', 'invite link'], ['#/alone', 'play alone'], ['#/how', 'how to play'], ['#/points', 'points'], ['#/settings', 'settings']];

/** `#/dev/menus` lists everything. `#/dev/menus/<state>` shows one. Any other route is the app on the pretend server. */
export default function MenusDemo() {
  const hash = useHash();
  const state = /^#\/dev\/menus\/([\w-]+)/.exec(hash)?.[1], show = state ? STATES[state] : undefined;
  if (show) return <NetContext value={net}><div className="app" key={state}>{show()}</div></NetContext>;
  if (hash.startsWith('#/dev')) {
    return (
      <main className="sheet" style={{ userSelect: 'text' }}>
        <h1>Menus</h1><p className="quiet">Pretend server, real screens</p>
        <ul style={{ lineHeight: 1.7 }}>{PAGES.map(([to, what]) => <li key={to}><a href={to}>{to}</a> {what}</li>)}</ul>
        <ul style={{ lineHeight: 1.7, columns: '220px' }}>{Object.keys(STATES).map((name) => <li key={name}><a href={`#/dev/menus/${name}`}>{name}</a></li>)}</ul>
      </main>
    );
  }
  return <NetContext value={net}><App /><Bar /></NetContext>;
}

function Bar() {
  const [open, setOpen] = useState(false);
  const trick = (name: string, run: () => void) => <button key={name} type="button" onClick={run} style={{ padding: '4px 8px', background: '#451529' }}>{name}</button>;
  return (
    <div className="dev-bar" style={{ position: 'fixed', right: 0, bottom: 0, zIndex: 90, display: 'flex', flexWrap: 'wrap', gap: 4, fontSize: 16, opacity: 0.8 }}>
      {open && [
        trick('lose my signal, 8 s', () => net.tricks?.loseMySignal(8)), trick('drop a friend', () => net.tricks?.dropFriend()), trick('a friend is away', () => net.tricks?.friendAway()), trick('friends come back', () => net.tricks?.friendsBack()), trick('I am away', () => net.tricks?.meAway()),
        trick('next phase', () => net.tricks?.nextPhase()), trick('small error', () => net.tricks?.error('not-allowed')), trick('big error', () => net.tricks?.error('old-version')), trick('all demos', () => { location.hash = '#/dev/menus'; }),
      ]}
      {trick(open ? 'x' : 'dev', () => setOpen(!open))}
    </div>
  );
}
