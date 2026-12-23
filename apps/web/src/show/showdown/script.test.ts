import { settle } from '@scoop/rules';
import { parseCards } from 'poker-hands';
import type { Rows } from '@scoop/rules';
import { describe, expect, it } from 'vitest';
import { randomRound, seeded } from './rounds.testkit.ts';
import { makeScript, sum, type Step } from './script.ts';

const rows = (t: string) => t.split('|').map(parseCards) as Rows;
const kinds = (steps: Step[]) => steps.map((s) => s.kind);

describe('the steps of a showdown', () => {
  it('always add up to the result, overall and against each player', () => {
    const random = seeded(13), seen: Record<string, number> = {};
    const count = (what: string, yes = true) => { if (yes) seen[what] = (seen[what] ?? 0) + 1; };
    for (let n = 0; n < 20000; n++) {
      const { showdown: { result, seats, rows }, you } = randomRound(random), me = seats.indexOf(you);
      const steps = makeScript(result, me, rows.map(Boolean));
      const against = seats.map((_, i) => sum(steps.map((s) => s.change[i]!)));
      const wanted = seats.map((_, i) => result.pairs[me]![i]?.total ?? 0);
      if (against.join() !== wanted.join() || sum(against) !== result.players[me]!.points) expect({ n, against }).toEqual({ n, against: wanted });
      for (const s of steps) count(s.kind);
      count('whole table', steps.some((s) => s.kind === 'scoop' && s.all));
      count(`you ${result.players[me]!.status}`);
      count('foul, and their bonus', steps[0]!.kind === 'your-foul' && steps.some((s) => s.kind === 'their-bonuses'));
      count('chance', steps.some((s) => s.kind === 'turn' && s.chance));
    }
    // the rounds really did cover everything
    for (const what of ['your-foul', 'fouls', 'compare', 'watch', 'your-bonus', 'their-bonuses', 'scooped', 'scoop', 'whole table', 'you foul', 'you out-of-time', 'you sat-out', 'you played', 'foul, and their bonus', 'chance']) {
      expect(seen[what] ?? 0, what).toBeGreaterThan(20);
    }
    // Many rounds, so a busy machine needs more than the usual 5 seconds.
  }, 30_000);

  it('plays the round from the rules to +40', () => {
    const hands = ['Qs Qd 4c|5c 6d 7s 8c 9d|Ah Jh 9h 6h 3h', '3d 3c Ad|5h 6s 7d 8s 9s|Qh Th 8h 7h 2h', 'As 9c 4s|Js Jd 5s 5d Tc|Ks Kd Kc 2s 2d', 'Kh 8d 4d|Ac Qc Jc 7c 2c|Ts Td 4h 3s 6c'].map(rows);
    const result = settle(hands.map((rows) => ({ status: 'played', rows })));
    expect(result.players.map((p) => p.points)).toEqual([40, 8, -1, -47]);
    const steps = makeScript(result, 0, [true, true, true, true]);
    expect([1, 2, 3].map((i) => sum(steps.map((s) => s.change[i]!)))).toEqual([9, 10, 21]);
    expect(steps[0]).toEqual({ kind: 'fouls', who: [3], change: [0, 0, 0, 6] });
  });

  it('charges their bonuses when you foul, and still turns their cards', () => {
    const result = settle([
      { status: 'played', rows: rows('Qs Qd 4c|Ah Jh 8h 6h 3h|9d 8c 7s 6d 5c') },
      { status: 'played', rows: rows('Ks Kc 2d|Ts Td Tc 4s 2c|As Js 8s 5s 3s') },
    ]);
    const steps = makeScript(result, 0, [true, true]);
    expect(kinds(steps)).toEqual(['your-foul', 'turn', 'their-bonuses', 'row-end', 'turn', 'their-bonuses', 'row-end', 'turn', 'their-bonuses', 'row-end', 'end']);
    expect(steps.map((s) => s.change[1])).toEqual([-6, 0, -8, 0, 0, -2, 0, 0, -4, 0, 0]);
  });

  it('turns nothing when nobody has cards to show', () => {
    const result = settle([{ status: 'out-of-time' }, { status: 'sat-out' }]);
    expect(kinds(makeScript(result, 0, [false, false]))).toEqual(['your-foul', 'end']);
  });

  it('lets you watch when you were not in the round at all', () => {
    const result = settle([{ status: 'played', rows: rows('7h 5h 3c|4s 4h Qs Jd 9h|Kd Kc 8c 8s As') }, { status: 'played', rows: rows('7d 3h 2d|6h 6s Js 9c 8d|Ad Ah Kh Ks Qc') }]);
    const steps = makeScript(result, -1, [true, true]);
    expect(kinds(steps)).toEqual(['turn', 'watch', 'row-end', 'turn', 'watch', 'row-end', 'turn', 'watch', 'row-end', 'end']);
    expect(steps.every((s) => sum(s.change) === 0)).toBe(true);
  });
});
