import { readFileSync } from 'node:fs';
import { parseCards } from 'poker-hands';
import { describe, expect, it } from 'vitest';
import { emptySpots, isLegalPlacement, rowBonus, rowsFromSpots, settle, type Entry, type RowIndex, type Rows } from '../src/index.ts';

interface Vectors {
  bonuses: { row: 'top' | 'middle' | 'bottom'; cards: string; bonus: number }[];
  rounds: { players: { rows: string[]; ranOutOfTime: boolean }[]; points: number[] }[];
}
const vectors = JSON.parse(readFileSync(new URL('../../../design/rules/vectors.json', import.meta.url), 'utf8')) as Vectors;
const rows = (...text: string[]) => text.map(parseCards) as Rows;
const played = (...text: string[]): Entry => ({ status: 'played', rows: rows(...text) });

describe('design/rules/vectors.json', () => {
  it('has the rounds and bonuses we expect', () => {
    expect(vectors.rounds).toHaveLength(200);
    expect(vectors.bonuses.length).toBeGreaterThan(20);
  });
  it.each(vectors.bonuses)('$row $cards pays $bonus', ({ row, cards, bonus }) => {
    expect(rowBonus(parseCards(cards), ['top', 'middle', 'bottom'].indexOf(row) as RowIndex)).toBe(bonus);
  });
  it.each(vectors.rounds.map((r, i) => [i, r] as const))('round %i', (_, round) => {
    const result = settle(round.players.map((p): Entry => (p.ranOutOfTime ? { status: 'out-of-time' } : played(...p.rows))));
    expect(result.players.map((p) => p.points)).toEqual(round.points);
    expect(round.points.reduce((a, b) => a + b, 0)).toBe(0);
  });
});

describe('settle', () => {
  const strong = played('As Ad 2c', 'Ks Kd Kc 3h 4h', '9s Ts Js Qs 8s');
  const weak = played('3s 4d 6c', '5s 5d 7c 8h 9h', '6s 6d Tc Jh Qh');
  const foul = played('Ah Ac 6h', '2s 3d 7h 8d Jd', '2d 4c 5c 7d 9d');

  it('leaves out someone who sat out', () => {
    const { players, pairs } = settle([strong, weak, { status: 'sat-out' }]);
    expect(players[2]).toEqual({ status: 'sat-out', bonuses: [0, 0, 0], points: 0 });
    expect(pairs[0]![2]).toBeNull();
    expect(players[0]!.points).toBe(-players[1]!.points);
  });
  it('gives nobody points when both foul', () => {
    expect(settle([foul, { status: 'out-of-time' }]).players.map((p) => [p.status, p.points])).toEqual([['foul', 0], ['out-of-time', 0]]);
  });
  it('takes a hand that was given up for a foul', () => {
    expect(settle([strong, { status: 'gave-up' }])).toEqual(settle([strong, foul]));
  });
  it('pays 6 and bonuses against a foul', () => {
    const { pairs } = settle([strong, foul]);
    expect(pairs[0]![1]).toMatchObject({ rows: [0, 0, 0], scoop: 0, foul: 6, bonus: 26, total: 32 });
  });
  it('can play without bonuses', () => {
    expect(settle([strong, weak], { bonuses: false }).pairs[0]![1]).toMatchObject({ rows: [1, 1, 1], scoop: 3, bonus: 0, total: 6 });
  });
});

describe('placement', () => {
  const dealt = parseCards('As Ks Qs Js Ts 9s 8s 7s 6s 5s 4s 3s 2s');
  it('accepts a partly filled board', () => expect(isLegalPlacement(emptySpots().with(4, 'As'), dealt)).toBe(true));
  it('refuses cards that were not dealt, copies and nonsense', () => {
    expect(isLegalPlacement(emptySpots().with(0, 'Ah'), dealt)).toBe(false);
    expect(isLegalPlacement(emptySpots().with(0, 'As').with(1, 'As'), dealt)).toBe(false);
    for (const bad of [null, {}, [], dealt.slice(1), [...dealt.slice(1), undefined], Array(13)]) expect(isLegalPlacement(bad, dealt)).toBe(false);
  });
  it('makes rows only from a full board', () => {
    expect(rowsFromSpots([...dealt])?.map((r) => r.length)).toEqual([3, 5, 5]);
    expect(rowsFromSpots([...dealt].with(3, null as never))).toBeNull();
  });
});
