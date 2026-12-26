import { useState } from 'react';
import { parseCards, type Card } from 'poker-hands';
import type { Face, SeatView, Showdown } from '@scoop/protocol';
import { isFoul, rowsFromSpots, settle, type Rows, type Spots } from '@scoop/rules';
import { ShowdownScreen } from '../show/ShowdownScreen.tsx';
import { MatchEndScreen } from '../show/MatchEndScreen.tsx';
import { ArrangeScreen } from '../table/ArrangeScreen.tsx';

/**
 * `#/dev/social/<key>`: the moments in the pictures for social media and shared links. `npm run social` takes them: see apps/social/README.md.
 * Fixed deals, scored by the real rules. A hand that could not be dealt, or totals that could not happen, throw instead of making a picture.
 */
const PEOPLE = { nina: 'Nina', kenji: 'Kenji', rafa: 'Rafa' } as const satisfies Partial<Record<Face, string>>;
type Who = keyof typeof PEOPLE;
const must = (ok: boolean, what: string) => { if (!ok) throw new Error(`Not an honest picture: ${what}`); };
const seat = (i: number, name: string, face: Face, change: Partial<SeatView>): SeatView => ({ seat: i, name, face, connected: true, heldUntil: null, away: false, returning: false, ready: true, set: false, placed: 0, total: 0, ...change });

/** Someone at the table while you arrange. Only what the game shows of them. */
interface Other { who: Who; placed: number; total: number; set?: boolean }
interface Arranging {
  heading: string;
  /** Three rows, '.' for an empty spot. */
  boards: string[];
  /** What is still in the hand, left to right. */
  hand: string;
  others?: Other[];
  total?: number;
  /** Points of the hands before this one, alone. */
  done?: number[];
  of?: number;
  best?: number;
  left?: number;
}
const spots = (board: string): Spots => {
  const all = board.split(/[\s|]+/).map((c) => (c === '.' ? null : parseCards(c)[0]!));
  must(all.length === 13, `${board} has ${all.length} spots`);
  return all;
};

function Arrange({ of: it }: { of: Arranging }) {
  const [now] = useState(() => {
    const boards = it.boards.map(spots), hand = parseCards(it.hand), dealt = [...boards.flat().filter((c): c is Card => !!c), ...hand];
    const others = (it.others ?? []).map((o, i) => seat(i + 1, PEOPLE[o.who], o.who, { placed: o.placed, total: o.total, set: !!o.set }));
    must(new Set(dealt).size === dealt.length, 'a card twice');
    must([13, 15, 17].includes(dealt.length / boards.length), `${dealt.length} cards dealt`);
    must((others.length + 1) * dealt.length <= 52, 'more cards than a deck');
    must(others.reduce((sum, o) => sum + o.total, it.total ?? 0) === 0, 'totals that are not 0 together');
    return { boards: boards as [Spots] | [Spots, Spots], hand: { cards: hand, sort: null }, dealt, others, deadline: others.length ? Date.now() + (it.left ?? 60) * 1000 : null };
  });
  const { done } = it;
  return (
    <ArrangeScreen
      dealId="social" {...now} clock={90} isSet={false} me={{ name: '', face: 'you', total: it.total ?? 0 }} heading={it.heading} short={{ heading: it.heading.replace(' of ', '/'), longest: 11 }}
      {...(done ? { run: { done, of: it.of ?? 10, total: done.reduce((a, b) => a + b, 0), bestOne: Math.max(it.best ?? 0, ...done), bestRun: null } } : {})}
      onArrange={() => {}} onSet={() => {}} onMenu={() => {}}
    />
  );
}

/** Your hand, then theirs. `before`: match points before this round. */
interface Round { hands: string[]; who: Who[]; before: number[]; foul?: boolean }
const rows = (hand: string): Rows => rowsFromSpots(spots(hand))!;
function played({ hands, who, before, foul = false }: Round): { showdown: Showdown; seats: SeatView[] } {
  const all = hands.map(rows), cards = all.flat(2);
  must(new Set(cards).size === cards.length, 'a card twice');
  must(before.reduce((a, b) => a + b, 0) === 0, 'totals that are not 0 together');
  all.forEach((r, i) => must(isFoul(r) === (foul && i === 0), `hand ${i} ${isFoul(r) ? 'fouls' : 'does not foul'}`));
  const result = settle(all.map((r) => ({ status: 'played', rows: r })));
  return {
    showdown: { seats: hands.map((_, i) => i), rows: all, result, before },
    seats: hands.map((_, i) => seat(i, i ? PEOPLE[who[i - 1]!] : 'You', i ? who[i - 1]! : 'you', { set: true, placed: 13, total: before[i]! + result.players[i]!.points })),
  };
}
function Show({ round }: { round: Round }) {
  const [made] = useState(() => played(round));
  return <div style={{ position: 'relative', height: '100%' }}><ShowdownScreen {...made} you={0} onDone={() => {}} /></div>;
}

const ARRANGING: Record<string, Arranging> = {
  hand: {
    heading: 'Round 4 of 10', total: 14, left: 64,
    boards: ['. . . | Js Jc . . . | 8s 8h 8d Qc Qd'], hand: 'Kh Ks 9c 4d 4h 3c',
    others: [{ who: 'nina', placed: 8, total: 9 }, { who: 'kenji', placed: 5, total: -4 }, { who: 'rafa', placed: 10, total: -19 }],
  },
  five: {
    heading: 'Round 2 of 10', total: -3, left: 71,
    boards: ['. . . | As Ad Tc Ts . | . . . . .'], hand: 'Kh Qc Jh 9h 8c 7d 6s 5h 4c 3d 2h',
    others: [{ who: 'nina', placed: 6, total: 3 }],
  },
  friends: {
    heading: 'Round 7 of 10', total: 21, left: 47,
    boards: ['. . . | Th 9c 8s . . | Kd Qd 8d 5d 2d'], hand: 'As Ac 7h 6c 4h',
    others: [{ who: 'nina', placed: 9, total: 6 }, { who: 'kenji', placed: 13, total: -10, set: true }, { who: 'rafa', placed: 5, total: -17 }],
  },
  two: {
    heading: 'Round 3 of 5', of: 5, done: [19, 8], best: 31,
    boards: ['Qh . . | Ts Td 5c 5h . | Ks Kd 7c 7d 7h', '. . . | 9d 8c 7s 6h . | As Js 8s 6s 2s'], hand: 'Ah Kc Qd Jd 9h Tc 5d 4h 4c 3d 3c',
  },
  place: {
    heading: 'Hand 6 of 10', done: [6, 14, 0, 8, 12], best: 22,
    boards: ['Ah Ad . | Js Jc 4d 4s . | 9h 9d 9c Ts Tc'], hand: 'Kc Qd 8h 5s 2c 6d',
  },
};
const SHOWN: Record<string, Round> = {
  scoop: { who: ['kenji', 'rafa'], before: [5, -13, 8], hands: ['Th 9c 5h | Ah 5s 4d 3c 2c | Qh Qd Qc Ks Kd', '6s 3d 2d | 4c 4h Qs Jc 9s | Ad 8d 7d 6d 5d', '7c 6c 3h | Ac As Js Td 8c | Kh 9h 8h 7h 6h'] },
  royal: { who: ['nina', 'rafa'], before: [-6, 11, -5], hands: ['9s 9d 4c | 8c 8s 8d 5s 3d | Ah Kh Qh Jh Th', 'Kc 7d 2s | Js Jc 6d 6s Ad | Qs Qc Qd 3c 3s', 'As Jd 5c | Kd Ks 7c 4d 2h | Tc 9c 8h 7h 6h'] },
  foul: { foul: true, who: ['rafa'], before: [12, -12], hands: ['Qs Qd 4c | Ah Jh 8h 6h 3h | 9d 8c 7s 6d 5c', 'Ks Kc 2d | Ts Td Tc 4s 2c | As Js 8s 5s 3s'] },
};

export default function SocialDemo() {
  const key = location.hash.split('/')[3] ?? '';
  if (ARRANGING[key]) return <Arrange of={ARRANGING[key]} />;
  if (SHOWN[key]) return <Show round={SHOWN[key]} />;
  const totals = [58, 17, -21, -54], names = Object.keys(PEOPLE) as Who[];
  return (
    <MatchEndScreen
      seats={totals.map((total, i) => seat(i, i ? PEOPLE[names[i - 1]!] : 'You', i ? names[i - 1]! : 'you', { total, set: true, placed: 13 }))} you={0}
      facts={{ bestRound: { seats: [0], value: 31 }, mostBonus: { seats: [1], value: 46 }, mostFouls: { seats: [3], value: 2 } }}
      onPlayAgain={() => {}} onHome={() => {}}
    />
  );
}
