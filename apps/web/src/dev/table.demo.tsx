import { useMemo, useState } from 'react';
import { DECK, shuffle, type Card } from 'poker-hands';
import type { SeatView } from '@scoop/protocol';
import { emptySpots, marksFor, OPEN_TURNS, turnNow, turnsIn, type Special, type Spots } from '@scoop/rules';
import { sideOf, useHeldSize } from '../sleeve/Held.tsx';
import type { Use } from '../solo/sleeve.ts';
import { changeSettings, useSettings } from '../settings.ts';
import { ArrangeScreen } from '../table/ArrangeScreen.tsx';

/**
 * `#/dev/table?others=3&two=1&state=last10&bare=1`. States: deal, play, full, wait, last10, last5, lost, away, waiting-for-you.
 * `cards=15` or 17 deals more than are placed.
 * `open=1` to 6 is that turn of open face, `open=14` Fantasyland. `state=full` has that turn's cards down.
 * `from=12`, 110 or 178 is where the button begins with special cards in the corner. `total=-128` is your points with friends.
 * `streak=9`: so many hands in a row without a foul.
 * `out=2`: two of the first five were thrown away, so `open=6` is the extra turn.
 * `sleeve=look,change` holds those special cards, or `sleeve=` none, with the points on the edge.
 * `lost=4`: so many cards were left out, for `sleeve=found`.
 * Alone there is no clock, so no last10 or last5. `first` is a first run, without records. `bare` hides the strip of switches, for screenshots.
 */
const query = new URLSearchParams(location.hash.split('?')[1]);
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
  const fresh = state === 'deal', each = Number(query.get('cards') ?? 13), mine = two ? [...EXAMPLE, ...SECOND] : EXAMPLE;
  const dealt = [...mine, ...DECK.filter((c) => !mine.includes(c))].slice(0, fresh ? 52 : (two ? 2 : 1) * each), hand = fresh ? shuffle(dealt).slice(0, (two ? 2 : 1) * each) : dealt;
  const some = (cards: Card[], full: boolean): Spots => emptySpots().map((_, i) => (i >= 8 ? cards[i - 8]! : full ? cards[[8, 9, 12, 10, 11, 7, 6, 5][i]!]! : i >= 3 && i < 6 ? cards[i + 2]! : null));
  const full = state === 'full' || state === 'wait', board = (cards: Card[]) => (fresh ? emptySpots() : some(cards, full));
  const clock = 90, left = state === 'last10' ? 12 : state === 'last5' ? 6 : fresh ? clock : clock - 18;
  return {
    dealId: `${state}-${Math.random()}`, dealt: hand, clock, deadline: others ? Date.now() + left * 1000 : null, isSet: state === 'wait', others: people(others, state),
    boards: (two ? [board(EXAMPLE), board(SECOND)] : [board(EXAMPLE)]) as [Spots] | [Spots, Spots],
  };
}

/** Open face: turns before this one are on the board. */
function openAt(turn: number, full: boolean) {
  const spots = emptySpots(), order = [8, 9, 3, 4, 0, 10, 5, 11, 1, 12, 6, 7, 2], rest = [...EXAMPLE, ...SECOND];
  if (turn > 6) return { boards: [spots] as [Spots], dealt: rest.slice(0, 14), open: { turn: 0, turns: 1, place: 13, least: 13, fixed: [], fantasy: true } };
  const plan = OPEN_TURNS.pineapple, { deal } = plan[turn - 1]!, before = turn === 1 ? 0 : 5 + (turn - 2) * 2 - Number(query.get('out') ?? 0);
  for (const i of order.slice(0, before)) spots[i] = EXAMPLE[(i + 5) % 13]!;
  const fixed = spots.filter((c) => c !== null), now = rest.filter((c) => !fixed.includes(c)).slice(-deal), { place, least } = turnNow(plan, turn - 1, before, now);
  if (full) order.slice(before, before + place).forEach((i, k) => { spots[i] = now[k]!; });
  return { boards: [spots] as [Spots], dealt: [...fixed, ...now], open: { turn: turn - 1, turns: turnsIn(plan, turn - 1, before), place, least, fixed, fantasy: false } };
}

/** Friends' boards for that turn. The last one is in Fantasyland with `&fantasy=1`. `wait=1` makes it the first friend's turn. */
function openWith(others: SeatView[], turn: number, mine: Card[]): { others: SeatView[]; round: { deal: number; dealer: number; turn: number; you: number } } {
  const rest = shuffle(DECK.filter((c) => !mine.includes(c)), (n) => (turn * 7919) % n), after = turn > 5 ? 9 : 3 + turn * 2;
  return {
    round: { deal: 1, dealer: others.at(-1)?.seat ?? 0, turn: query.has('wait') ? others[0]!.seat : 0, you: 0 },
    others: others.map((o, i) => {
      const cards = rest.splice(0, 13), order = [8, 3, 9, 0, 4, 10, 5, 11, 1, 12, 6, 7, 2], board = emptySpots(), fantasy = query.has('fantasy') && i === others.length - 1;
      if (!fantasy) order.slice(0, after).forEach((spot, k) => { board[spot] = cards[k]!; });
      return { ...o, set: false, placed: fantasy ? 6 : after, board, fantasy };
    }),
  };
}

const USE: Record<Special, Use> = { doubt: 'after-foul', loose: 'swap', change: 'swap', more: 'play', look: 'after-result', sweep: 'swap', double: 'play', slip: 'slip', found: 'found', fresh: 'fresh', rewind: 'rewind' };

export default function TableDemo() {
  const [n, setN] = useState(Number(query.get('others') ?? 3)), [two, setTwo] = useState(query.get('two') === '1');
  const [state, setState] = useState((query.get('state') ?? 'deal') as State), [take, again] = useState(0);
  const first = useMemo(() => start(two ? 0 : n, two, state), [n, two, state, take]);
  const [now, change] = useState(first), [was, setWas] = useState(first), { lessMotion } = useSettings();
  if (was !== first) { setWas(first); change(first); }
  const everyone = (c: (o: SeatView) => Partial<SeatView>) => change((q) => ({ ...q, others: q.others.map((o) => ({ ...o, ...c(o) })) }));
  const next = () => change((q) => { const i = q.others.findIndex((o) => !o.set); return { ...q, others: q.others.map((o, k) => (k === i ? { ...o, set: true, placed: 13 } : o)) }; });
  const openProps = useMemo(() => {
    if (!query.has('open')) return {};
    const turn = Number(query.get('open')), at = openAt(turn, state === 'full'), waits = query.has('wait');
    if (!n) return at;
    const { others, round } = openWith(people(n, state), turn, at.dealt);
    return { ...at, others, isSet: waits, ...(waits && { dealt: at.open.fixed, boards: [at.boards[0].map((c) => (c && (at.open.fixed as Card[]).includes(c) ? c : null))] as [Spots] }), open: { ...at.open, round }, clock: 30, deadline: Date.now() + 22_000 };
  }, [n, state]);
  const size = useHeldSize(), held = query.get('sleeve')?.split(',').filter(Boolean) as Special[] | undefined;
  const sleeve = held && { barFrom: sideOf(held.length, size), sleeve: { runId: 'demo', marks: marksFor('sleeve', Number(query.get('cards') ?? 15) as 15), before: 20, held: held.map((card) => ({ card, use: USE[card] })), fresh: false, dusk: false, double: query.has('double'), onSwap: () => {}, onPlay: () => {}, open: { leftOut: (['Kc', '2s', 'Th', '9h'] as Card[]).slice(0, Number(query.get('lost') ?? 2)), lastTurn: query.has('open') ? openAt(Number(query.get('open')), false).open.fixed.slice(-2) : [], onPlay: () => {} } } };
  Object.assign(window, { table: { next, everyone, now, change } });
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <ArrangeScreen
          {...now} {...openProps} me={{ name: 'Igor', face: 'you', total: Number(query.get('total') ?? 14) }}
          heading={two ? 'Round 2 of 5' : n ? 'Round 4 of 10' : 'Hand 4 of 10'} short={{ heading: two ? 'Round 2/5' : n ? 'Round 4/10' : 'Hand 4/10', longest: two ? 9 : n ? 11 : 10 }}
          barFrom={query.has('from') ? Number(query.get('from')) : undefined} {...(two ? { run: { done: [19], of: 5, total: 19, bestOne: 27, bestRun: null } } : n ? {} : { run: query.has('first') ? { done: [], of: 10, total: 0, bestOne: null, bestRun: null } : { done: [6, 14, 0], of: 10, total: 20, bestOne: 16, bestRun: 84, streak: Number(query.get('streak') ?? 0) } })}
          {...sleeve} onArrange={() => {}} onSet={() => setTimeout(() => change((q) => ({ ...q, isSet: true })), 120)} onMenu={() => {}} onGiveUp={query.has('open') && Number(query.get('open')) <= 6 ? () => {} : undefined}
          {...(two || !n ? {} : { onEdit: () => setTimeout(() => change((q) => ({ ...q, isSet: false })), 120) })}
        />
      </div>
      {!query.has('bare') && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: 8, fontSize: 16, background: '#000' }}>
          <select value={state} onChange={(e) => setState(e.target.value as State)}>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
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
