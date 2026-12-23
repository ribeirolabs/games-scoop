import { useMemo, useState } from 'react';
import { DECK, shuffle, type Card } from 'poker-hands';
import type { SeatView } from '@scoop/protocol';
import { emptySpots, type Spots } from '@scoop/rules';
import { changeSettings, useSettings } from '../settings.ts';
import { ArrangeScreen } from '../table/ArrangeScreen.tsx';

/**
 * `#/dev/table?others=3&two=1&state=last10&bare=1`. States: deal, play, full, wait, last10, last5, lost, away, waiting-for-you.
 * `bar=f` (double taps), `g` (the same and a reset icon), `d` (on the table), `e` (the same, Fill at the bottom), `a`, `b` or `c` tries a layout with "Fill the rest", and `fill=Some words` renames that button. Without `bar` it is the game as it is.
 * `first` is a first run, without records. `bare` hides the strip of switches, for screenshots.
 */
const query = new URLSearchParams(location.hash.split('?')[1]);
const TRIALS = [undefined, 'f', 'g', 'd', 'e', 'a', 'b', 'c'] as const;
const EXAMPLE = 'As Jh 8h 6h 3h 5c 6d 7s Qs Qd 9d 8c 4c'.split(' ') as Card[];
const SECOND = 'Kc Ks Kd 2s 2d Js Jd 5s Ah Tc 9c 5d 4s'.split(' ') as Card[];
const STATES = ['deal', 'play', 'full', 'wait', 'last10', 'last5', 'lost', 'away', 'waiting-for-you'] as const;
type State = (typeof STATES)[number];

const seat = (i: number, change: Partial<SeatView>): SeatView => ({ seat: i, name: '', face: 'marina', connected: true, heldUntil: null, away: false, returning: false, ready: true, set: false, placed: 0, total: 0, ...change });
function people(n: number, state: State): SeatView[] {
  const quick = state === 'waiting-for-you', lost = state === 'lost', away = state === 'away';
  return [
    seat(1, { name: 'Marina', face: 'marina', total: 22, placed: 8, set: quick }),
    seat(2, { name: 'Bia', face: 'bia', total: -5, placed: 13, set: state !== 'deal' }),
    seat(3, { name: 'Teo', face: 'teo', total: -31, placed: 5, set: quick, connected: !lost && !away, away, heldUntil: lost ? Date.now() + 48_000 : null }),
  ].slice(3 - n);
}
function start(others: number, two: boolean, state: State) {
  const fresh = state === 'deal', dealt = fresh ? shuffle(DECK).slice(0, two ? 26 : 13) : two ? [...EXAMPLE, ...SECOND] : EXAMPLE;
  const some = (cards: Card[], full: boolean): Spots => emptySpots().map((_, i) => (i >= 8 ? cards[i - 8]! : full ? cards[[8, 9, 12, 10, 11, 7, 6, 5][i]!]! : i >= 3 && i < 6 ? cards[i + 2]! : null));
  const full = state === 'full' || state === 'wait', board = (cards: Card[]) => (fresh ? emptySpots() : some(cards, full));
  const clock = two ? 150 : 90, left = state === 'last10' ? 12 : state === 'last5' ? 6 : fresh ? clock : clock - 18;
  return {
    dealId: `${state}-${Math.random()}`, dealt, clock, deadline: Date.now() + left * 1000, isSet: state === 'wait', others: people(others, state),
    boards: (two ? [board(EXAMPLE), board(SECOND)] : [board(EXAMPLE)]) as [Spots] | [Spots, Spots],
  };
}

export default function TableDemo() {
  const [n, setN] = useState(Number(query.get('others') ?? 3)), [two, setTwo] = useState(query.get('two') === '1');
  const [state, setState] = useState((query.get('state') ?? 'deal') as State), [take, again] = useState(0);
  const [trial, setTrial] = useState(TRIALS.find((b) => b === query.get('bar')));
  const first = useMemo(() => start(two ? 0 : n, two, state), [n, two, state, take]);
  const [now, change] = useState(first), [was, setWas] = useState(first), { lessMotion } = useSettings();
  if (was !== first) { setWas(first); change(first); }
  const everyone = (c: (o: SeatView) => Partial<SeatView>) => change((q) => ({ ...q, others: q.others.map((o) => ({ ...o, ...c(o) })) }));
  const next = () => change((q) => { const i = q.others.findIndex((o) => !o.set); return { ...q, others: q.others.map((o, k) => (k === i ? { ...o, set: true, placed: 13 } : o)) }; });
  Object.assign(window, { table: { next, everyone, now, change } });
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <ArrangeScreen
          {...now} trial={trial} fillName={query.get('fill') ?? undefined} me={{ name: 'Igor', face: 'you', total: 14 }}
          heading={two ? 'Round 2 of 5' : n ? 'Round 4 of 10' : 'Hand 4 of 10'} {...(two ? { run: { done: [19], of: 5, total: 19, bestOne: 27, bestRun: null } } : n ? {} : { run: query.has('first') ? { done: [], of: 10, total: 0, bestOne: null, bestRun: null } : { done: [6, 14, 0], of: 10, total: 20, bestOne: 16, bestRun: 84 } })}
          onArrange={() => {}} onSet={() => setTimeout(() => change((q) => ({ ...q, isSet: true })), 120)} onPointsGuide={() => {}}
          {...(two || !n ? {} : { onEdit: () => setTimeout(() => change((q) => ({ ...q, isSet: false })), 120) })}
        />
      </div>
      {!query.has('bare') && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: 8, fontSize: 16, background: '#000' }}>
          <select value={state} onChange={(e) => setState(e.target.value as State)}>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
          {TRIALS.map((b) => <button key={b ?? 'now'} type="button" aria-pressed={b === trial} onClick={() => setTrial(b)}>{b ? `Bar ${b}` : 'Bar today'}</button>)}
          <button type="button" onClick={() => again(take + 1)}>Again</button>
          {[0, 1, 2, 3].map((k) => <button key={k} type="button" onClick={() => { setTwo(false); setN(k); }}>{k} others</button>)}
          <button type="button" onClick={() => setTwo(true)}>Two boards</button>
          <button type="button" onClick={next}>Someone sets</button>
          <button type="button" onClick={() => everyone((o) => ({ placed: Math.min(13, o.placed + 1) }))}>They place</button>
          <button type="button" onClick={() => everyone((o) => (o.seat === 3 ? { connected: !o.connected, heldUntil: o.connected ? Date.now() + 60_000 : null } : {}))}>Teo drops</button>
          <button type="button" onClick={() => everyone((o) => (o.seat === 3 ? { away: !o.away, connected: o.away, heldUntil: null } : {}))}>Teo is away</button>
          <button type="button" onClick={() => change((q) => ({ ...q, deadline: Date.now() + 11_000 }))}>Last 10 s</button>
          <button type="button" onClick={() => changeSettings({ lessMotion: !lessMotion })}>Less motion {lessMotion ? 'on' : 'off'}</button>
        </div>
      )}
    </div>
  );
}
