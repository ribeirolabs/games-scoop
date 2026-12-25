/** Made-up rounds for the tests and the demo page. Not in the game. */
import type { Face, MatchFacts, SeatIndex, SeatView, Showdown } from '@scoop/protocol';
import { POINTS, settle, type Entry, type PairResult, type PlayerResult, type Rows } from '@scoop/rules';
import { parseCards } from 'poker-hands';

export const seat = (i: SeatIndex, name: string, face: Face, total: number, more: Partial<SeatView> = {}): SeatView => ({
  seat: i, name, face, total, connected: true, heldUntil: null, away: false, returning: false, ready: false, set: true, placed: 13, ...more,
});

interface Player { name: string; face: Face; before: number; bonus?: number; status?: PlayerResult['status']; more?: Partial<SeatView> }
type Row3 = [number, number, number];
export interface Case { showdown: Showdown; seats: SeatView[]; you: SeatIndex; round: number; rounds: number; paused?: boolean }

/** Scores the same way as the real rules, from who won which row. `rows['0-1']` is seat 0 against seat 1. */
function round(no: number, players: Player[], rows: Record<string, Row3> = {}, rounds = 10): Case {
  const status = players.map((p) => p.status ?? 'played'), bonus = players.map((p, i) => (status[i] === 'played' ? (p.bonus ?? 0) : 0));
  const pairs = players.map((_, i) => players.map((_, j): PairResult | null => {
    if (i === j || status[i] === 'sat-out' || status[j] === 'sat-out') return null;
    const a = status[i] === 'played', b = status[j] === 'played';
    const won: Row3 = !a || !b ? [0, 0, 0] : (rows[`${i}-${j}`] ?? (rows[`${j}-${i}`]?.map((r) => (r ? -r : 0)) as Row3 | undefined) ?? [0, 0, 0]);
    const sum = won[0] + won[1] + won[2], scoop = Math.abs(sum) === 3 ? Math.sign(sum) * POINTS.scoop : 0;
    const foul = a === b ? 0 : a ? POINTS.foul : -POINTS.foul, b_ = bonus[i]! - bonus[j]!;
    return { rows: won, scoop, foul, bonus: b_, total: sum + scoop + foul + b_ };
  }));
  const points = pairs.map((p) => p.reduce((n, x) => n + (x?.total ?? 0), 0));
  return {
    you: 0, round: no, rounds,
    seats: players.map((p, i) => seat(i, p.name, p.face, p.before + points[i]!, p.more)),
    showdown: {
      seats: players.map((_, i) => i), rows: players.map(() => null), before: players.map((p) => p.before),
      result: { pairs, players: players.map((_, i) => ({ status: status[i]!, bonuses: [bonus[i]!, 0, 0], points: points[i]! })) },
    },
  };
}

const you = (before: number, p: Partial<Player> = {}): Player => ({ name: 'Igor', face: 'you', before, ...p });
const marina = (before: number, p: Partial<Player> = {}): Player => ({ name: 'Marina', face: 'marina', before, ...p });
const bia = (before: number, p: Partial<Player> = {}): Player => ({ name: 'Bia', face: 'bia', before, ...p });
const teo = (before: number, p: Partial<Player> = {}): Player => ({ name: 'Teo', face: 'teo', before, ...p });
const dropped = { connected: false, heldUntil: 0 }, away = { connected: false, away: true };
/** Someone who was away before the deal: not in the showdown at all. */
const notDealt = (c: Case, ...extra: SeatView[]): Case => ({ ...c, seats: [...c.seats, ...extra].sort((a, b) => a.seat - b.seat) });

/** A round with real cards, scored by the real rules. */
function dealt(no: number, players: Player[], hands: string[]): Case {
  const entries = hands.map((h): Entry => (h === 'late' ? { status: 'out-of-time' } : h === 'out' ? { status: 'sat-out' } : { status: 'played', rows: h.split('|').map(parseCards) as Rows }));
  const c = round(no, players), result = settle(entries), before = c.showdown.before;
  return {
    ...c, seats: c.seats.map((s, i) => ({ ...s, total: before[i]! + result.players[i]!.points })),
    showdown: { ...c.showdown, result, rows: entries.map((e) => (e.status === 'played' ? e.rows : null)) },
  };
}

export const cases: Record<string, Case> = {
  'The round in the rules': dealt(4, [you(14), marina(22), bia(-5), teo(-31)], [
    'Qs Qd 4c|5c 6d 7s 8c 9d|Ah Jh 9h 6h 3h', 'As 9c 4s|Js Jd 5s 5d Tc|Ks Kd Kc 2s 2d', '3d 3c Ad|5h 6s 7d 8s 9s|Qh Th 8h 7h 2h', 'Kh 8d 4d|Ac Qc Jc 7c 2c|Ts Td 4h 3s 6c']),
  'Hands: two players, a scoop': dealt(2, [you(0), marina(0)], ['Th 9c 5h|Ah 5s 4d 3c 2c|Qh Qd Qc Ks Kd', '6s 3d 2d|4c 4h Qs Jc 9s|Ad 8d 7d 6d 5d']),
  'Hands: time’s up and sat out': dealt(3, [you(5), { name: 'MWMWMWMWMWMW', face: 'kenji', before: 9 }, bia(-14, { more: dropped })], ['Qs Qd Qh|5c 6d 7s 8c 9d|Ah Kh Jh Th 9h', 'late', 'out']),
  'You lose the lead': round(5, [you(54), marina(21, { bonus: 12 }), bia(3), teo(-78, { bonus: 9 })],
    { '1-0': [1, 1, 1], '3-0': [1, 1, -1], '1-2': [1, 1, 1], '3-2': [1, 1, 1], '1-3': [1, -1, 1], '0-2': [1, 1, -1] }),
  'Last to first': round(7, [you(-12, { bonus: 25 }), marina(9), bia(4), teo(-1)],
    { '0-1': [1, 1, 1], '0-2': [1, 1, 1], '0-3': [1, 1, 1] }),
  'First round': round(1, [you(0, { bonus: 4 }), marina(0), bia(0, { bonus: 2 }), teo(0)], { '0-1': [1, 1, -1], '3-1': [1, 1, 1] }),
  'Two players, you were scooped': round(3, [you(6), marina(-6, { bonus: 14 })], { '0-1': [-1, -1, -1] }),
  'Two players, level': round(3, [you(2), marina(-2)], { '0-1': [-1, -1, 0] }),
  'Three players, two share first': round(6, [you(3, { bonus: 4 }), marina(14), bia(-17)], { '0-1': [1, 0, 0], '1-2': [1, 1, 0], '0-2': [-1, 0, 0] }),
  'Four players, tie in the middle': round(6, [you(10), marina(-4, { bonus: 1 }), bia(0), teo(-6)], { '0-1': [1, 0, 0], '1-2': [1, 0, 0], '2-3': [1, 0, 0] }),
  'Nobody moves': round(8, [you(20), marina(5), bia(-5), teo(-20)], { '0-1': [1, -1, 0], '0-2': [1, -1, 0] }),
  'Nobody scores, all level': round(2, [you(0), marina(0), bia(0), teo(0)]),
  'Bia lost signal and sat out': round(4, [you(8), marina(-3, { bonus: 9 }), bia(12, { status: 'sat-out', more: dropped }), teo(-17)],
    { '0-1': [1, -1, 1], '0-3': [1, 1, 1] }),
  'You sat out': round(4, [you(8, { status: 'sat-out' }), marina(-3, { bonus: 9 }), bia(12), teo(-17)], { '1-2': [1, -1, 1], '2-3': [1, 1, 1] }),
  'You fouled, and so did Teo': round(9, [you(31, { status: 'foul' }), marina(2, { bonus: 12 }), bia(-8), teo(-25, { status: 'out-of-time' })], { '1-2': [1, 1, -1] }),
  'Long names, large totals': round(19, [you(1204, { bonus: 47 }), { name: 'Wilhelmina M', face: 'dona', before: 1310, bonus: 3 }, { name: 'MWMWMWMWMWMW', face: 'kenji', before: -1187 }, { name: 'Bartholomew1', face: 'rafa', before: -1327, bonus: 72 }],
    { '0-1': [1, 1, 1], '0-2': [1, 1, 1], '3-0': [1, 0, 1], '1-2': [1, 1, -1] }, 20),
  'Bia is away, Teo is coming back': notDealt(round(7, [you(12, { bonus: 2 }), marina(40)], { '0-1': [1, 1, -1] }),
    seat(2, 'Bia', 'bia', -20, away), seat(3, 'Teo', 'teo', -32, { away: true, returning: true })),
  'The leader is away': notDealt(round(8, [you(12, { bonus: 9 }), marina(-3)], { '0-1': [1, 1, 1] }), seat(2, 'Wilhelmina M', 'dona', 30, away), seat(3, 'Teo', 'teo', -39, away)),
  'Long names, one coming back': round(8, [you(-40), { name: 'Wilhelmina M', face: 'dona', before: 1100, bonus: 22, more: { away: true, returning: true } }, { name: 'MWMWMWMWMWMW', face: 'kenji', before: -1060, more: { away: true, returning: true } }], { '1-0': [1, 1, 1] }),
  'Paused, everyone else is away': { ...round(5, [you(6), marina(-6, { more: away })], { '0-1': [1, 1, -1] }), paused: true },
  'You are away': (() => {
    const c = round(6, [marina(10), bia(4)], { '0-1': [1, 1, -1] }), at = (s: SeatView) => ({ ...s, seat: s.seat + 1 });
    return { ...c, seats: [seat(0, 'Igor', 'you', -14, { away: true }), ...c.seats.map(at)], showdown: { ...c.showdown, seats: [1, 2] } };
  })(),
  'Hands: as good as it gets': dealt(6, [you(-20), marina(22), bia(-5), teo(3)], [
    'Qs Qh Qd|5s 6s 7s 8s 9s|Tc Jc Qc Kc Ac', 'Kd 7d 2s|Js Jd 6d 6h Ad|3h 3s 3c 4h 4s', '8h 5d 2h|Th Td 4d 9c 2d|Ah As 8c 8d 7h', '9h 6c 2c|5h 5c Jh 7c 3d|Kh Ks 9d Ts 4c']),
  'Last round': round(10, [you(61, { bonus: 2 }), marina(58, { bonus: 8 }), bia(-20), teo(-99)], { '1-0': [1, 1, -1] }),
};

export interface End { seats: SeatView[]; you: SeatIndex; host: boolean; facts?: MatchFacts }
const names: [string, Face][] = [['Igor', 'you'], ['Marina', 'marina'], ['Bia', 'bia'], ['Teo', 'teo']];
const fact = (value: number, ...seats: SeatIndex[]) => ({ seats, value });
const end = (totals: number[], host = true, more: Partial<SeatView>[] = []): End => ({ you: 0, host, seats: totals.map((t, i) => seat(i, ...names[i]!, t, more[i])) });
export const ends: Record<string, End> = {
  'You win': { ...end([118, 36, -41, -113]), facts: { bestRound: fact(40, 0), mostBonus: fact(74, 1), mostFouls: fact(3, 3) } },
  'Marina wins, not host': end([52, 74, -97, -29], false),
  'Two players': end([-14, 14]),
  'Three players': end([30, -12, -18]),
  'You share first': { ...end([48, -30, 48, -66]), facts: { bestRound: fact(21, 0, 2), mostBonus: fact(31, 0, 1, 2, 3), mostFouls: null } },
  'Others share first': end([-20, 35, 35, -50], false),
  'Two level at the end': end([0, 0]),
  'Everyone level': end([0, 0, 0, 0]),
  'Tie for last': end([60, 10, -35, -35]),
  'Tie for second': end([60, -10, -10, -40]),
  'Long names, large totals, two away': { you: 0, host: false, facts: { bestRound: fact(168, 1, 2), mostBonus: fact(412, 2), mostFouls: fact(2, 0, 1, 3) }, seats: [
    seat(0, 'Igor', 'you', -310), seat(1, 'Wilhelmina M', 'dona', 1254, away), seat(2, 'MWMWMWMWMWMW', 'kenji', 283), seat(3, 'Bartholomew1', 'rafa', -1227, away)] },
  'Long names share first': { you: 0, host: true, seats: [seat(0, 'Igor', 'you', -90), seat(1, 'Wilhelmina M', 'dona', 45), seat(2, 'MWMWMWMWMWMW', 'kenji', 45)] },
};
