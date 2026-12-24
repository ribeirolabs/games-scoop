import { useState, type ReactNode } from 'react';
import { DECK, parseCards, type Card } from 'poker-hands';
import { emptySpots, type Spots } from '@scoop/rules';
import { changeSettings, useSettings } from '../settings.ts';
import { ResultScreen } from '../solo/ResultScreen.tsx';
import { RunEndScreen } from '../solo/RunEndScreen.tsx';
import { readCards } from '../solo/records.ts';
import { deal, finish, lengthOf, newRun, NO_RECORDS, type Mode, type Records, type Run } from '../solo/run.ts';
import { SoloGame } from '../solo/SoloGame.tsx';

/**
 * `#/dev/solo` lists every state, `#/dev/solo/record` opens one. "Play" is the real thing and saves like the game does.
 * The rest is made up and saves nothing.
 */
const H = {
  record: '4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd', // 18
  six: '6c 7s 2c 3h 3d 8c 9d Jh Ks Kh Kd 4s 4d', // 6
  fourteen: 'Qc Qs 2c 5h 5d 8c 9d 9h Ks Kh Kd 4s 4d', // 7 + 6
  foul: 'Ks Kh Kd Ts Th Td 7c 7h 4c 4s 2c Qs Qd',
  nothing: '2c 3s 5c 4h 4d 7c 9d Jh Ks Kh Qd 8s 6d',
  royal: 'Ac Ad Ah 9s 9c 9h 9d 2c Ts Js Qs Ks As',
  other: 'Jc Jd 3h 5c 6d 7s 8c 9d 2h 5h 8h 9h Jh',
};
const cards = (t: string): Card[] => parseCards(t);
const short = (t: string): Spots => cards(t).map((c, i) => (i % 5 === 1 ? null : c));

function made(mode: Mode, rounds: Spots[][], start: Records): { run: Run; records: Records } {
  let run = newRun({ mode, cards: 13 }, `demo-${Math.random()}`), records = start;
  for (const boards of rounds) {
    const rest = DECK.filter((c) => !boards.flat().includes(c)), full = boards.map((b) => b.map((c) => c ?? rest.shift()!));
    ({ run, records } = finish(deal(run, full.flat()), records, full));
    // Hands from when solo had a clock.
    const last = run.done.at(-1)!, results = last.boards.map((b, i) => (boards[i]!.includes(null) ? { spots: boards[i]!, status: 'out-of-time' as const, bonuses: [0, 0, 0] as [number, number, number], points: 0 } : b));
    run = { ...run, done: [...run.done.slice(0, -1), { ...last, boards: results, points: results.reduce((sum, b) => sum + b.points, 0) }] };
  }
  return { run, records };
}
const best = (hand: number, run: number): Records => ({ ...NO_RECORDS, one: { bestHand: hand, bestRun: run } });
const two = (round: number | null): Records => ({ ...NO_RECORDS, two: { bestRound: round, lastRun: 19 } });
const before = [H.six, H.fourteen, H.foul].map((h) => [cards(h)]);
const full = (hands: string[]) => Array.from({ length: lengthOf('one') }, (_, i) => [cards(hands[i % hands.length]!)]);

const RESULTS: Record<string, () => { run: Run; records: Records }> = {
  record: () => made('one', [...before, [cards(H.record)]], best(16, 84)),
  plain: () => made('one', [...before, [cards(H.record)]], best(30, 84)),
  first: () => made('one', [[cards(H.record)]], NO_RECORDS),
  nothing: () => made('one', [...before, [cards(H.nothing)]], best(30, 84)),
  foul: () => made('one', [[cards(H.six)], [cards(H.foul)]], best(30, 84)),
  time: () => made('one', [...before, [short(H.record)]], best(30, 84)),
  'nothing-placed': () => made('one', [...before, [emptySpots()]], best(30, 84)),
  last: () => made('one', full([H.six, H.record, H.fourteen]), best(30, 84)),
  two: () => made('two', [[cards(H.record), cards(H.other)], [cards(H.record), cards(H.other)]], two(60)),
  'two-record': () => made('two', [[cards(H.record), cards(H.other)]], two(27)),
  'two-foul': () => made('two', [[cards(H.foul), cards(H.other)]], two(27)),
  'two-time': () => made('two', [[cards(H.record), short(H.other)]], two(27)),
};
const ENDS: Record<string, () => { run: Run; records: Records }> = {
  end: () => made('one', full([H.six, H.record, H.fourteen, H.foul]), best(30, 184)),
  'end-record': () => made('one', full([H.six, H.record, H.royal]), best(100, 84)),
  'end-first': () => made('one', full([H.six, H.record]), NO_RECORDS),
  'end-two': () => made('two', Array.from({ length: 5 }, () => [cards(H.record), cards(H.other)]), two(27)),
};

export default function SoloDemo() {
  const at = location.hash.split('/')[3] ?? '';
  const [turn, setTurn] = useState(0);
  const go = (name: string) => { location.hash = `#/dev/solo/${name}`; setTurn(turn + 1); };
  const { lessMotion } = useSettings();
  const home = () => go('');
  if (at === 'play-one' || at === 'play-two') return <SoloGame key={turn} mode={at === 'play-one' ? 'one' : 'two'} cards={readCards()} onHome={home} onMenu={() => alert('Menu')} />;
  if (RESULTS[at]) return <Fixed key={turn} make={RESULTS[at]}>{(s) => <ResultScreen {...s} onNext={home} onHome={home} />}</Fixed>;
  if (at === 'unsure' || at === 'two-unsure') {
    const make = RESULTS[at === 'unsure' ? 'plain' : 'two']!;
    return <Fixed key={turn} make={make}>{(s) => <ResultScreen {...s} best={{ points: 18, exact: false, boards: s.run.done.at(-1)!.boards.map((b) => [b.spots.slice(0, 3), b.spots.slice(3, 8), b.spots.slice(8)] as [Card[], Card[], Card[]]) }} onNext={home} onHome={home} />}</Fixed>;
  }
  if (ENDS[at]) return <Fixed key={turn} make={ENDS[at]}>{(s) => <RunEndScreen {...s} onAgain={home} onHome={home} />}</Fixed>;
  return (
    <main style={{ padding: 24, display: 'flex', flexWrap: 'wrap', gap: 16 }}>
      {['play-one', 'play-two', ...Object.keys(RESULTS), 'unsure', 'two-unsure', ...Object.keys(ENDS)].map((n) => <button key={n} style={{ padding: 12, background: 'var(--panel)' }} onClick={() => go(n)}>{n}</button>)}
      <label style={{ padding: 12 }}><input type="checkbox" checked={lessMotion} onChange={(e) => changeSettings({ lessMotion: e.target.checked })} /> Less motion</label>
    </main>
  );
}

function Fixed({ make, children }: { make: () => { run: Run; records: Records }; children: (s: { run: Run; records: Records }) => ReactNode }) {
  const [state] = useState(make);
  return children(state);
}
