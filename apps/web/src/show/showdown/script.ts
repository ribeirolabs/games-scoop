import { ROW_INDEXES, type RoundResult, type RowIndex } from '@scoop/rules';

/**
 * A showdown as a plain list of steps, read straight from the server's result. Nothing here looks at a card or scores one.
 * `change` is what the step does to your points against each player, in the order of `result.players`.
 * Over the whole list the changes add up to exactly your side of `result.pairs`.
 */
export type Step = { change: number[] } & (
  /** You fouled, or your time ran out. */
  | { kind: 'your-foul'; late: boolean }
  /** Everyone else who fouled or ran out of time. */
  | { kind: 'fouls'; who: number[] }
  /** Everybody's cards for one row turn over. `chance`: you won the first two rows from someone. */
  | { kind: 'turn'; row: RowIndex; chance: boolean }
  /** Rows compared with yours. `who` are the players you were compared with. */
  | { kind: 'compare'; row: RowIndex; who: number[] }
  /** You are only watching: what each player made from this row, against everyone. */
  | { kind: 'watch'; row: RowIndex; nets: number[]; who: number[] }
  | { kind: 'your-bonus'; row: RowIndex; amount: number }
  /** `amounts` is what each player's hand is worth, 0 for none. */
  | { kind: 'their-bonuses'; row: RowIndex; amounts: number[] }
  | { kind: 'row-end'; row: RowIndex }
  /** They won all three rows from you. */
  | { kind: 'scooped'; who: number[] }
  /** You won all three. `all`: from everyone in the round, and there were at least two. */
  | { kind: 'scoop'; who: number[]; all: boolean }
  | { kind: 'end' }
);
export type StepOf<K extends Step['kind']> = Extract<Step, { kind: K }>;

/** `me` is your place in `result.players`, or -1 when you were not in the round. `hasRows` says whose cards can be shown. */
export function makeScript(result: RoundResult, me: number, hasRows: readonly boolean[]): Step[] {
  const players = result.players.map((_, i) => i), others = players.filter((i) => i !== me);
  const mine = result.players[me], playing = !!mine && mine.status !== 'sat-out';
  const pair = (i: number) => (playing ? (result.pairs[me]?.[i] ?? null) : null);
  const each = (f: (i: number) => number) => players.map((i) => (pair(i) ? f(i) : 0));
  const none = players.map(() => 0);
  const clean = (i: number) => result.players[i]?.status === 'played';
  const steps: Step[] = [];

  if (playing && !clean(me)) {
    steps.push({ kind: 'your-foul', late: mine.status === 'out-of-time', change: each((i) => Math.min(0, pair(i)!.foul)) });
  }
  const fouled = others.filter((i) => !clean(i) && result.players[i]!.status !== 'sat-out');
  if (fouled.length) steps.push({ kind: 'fouls', who: fouled, change: each((i) => Math.max(0, pair(i)!.foul)) });

  const compared = playing && clean(me) ? others.filter((i) => clean(i) && pair(i)) : [];
  for (const row of hasRows.some(Boolean) ? ROW_INDEXES : []) {
    const chance = row === 2 && compared.some((i) => pair(i)!.rows[0] === 1 && pair(i)!.rows[1] === 1);
    steps.push({ kind: 'turn', row, chance, change: none });
    if (compared.length) steps.push({ kind: 'compare', row, who: compared, change: each((i) => pair(i)!.rows[row]) });
    if (!playing) {
      const who = others.filter(clean);
      const nets = players.map((i) => result.pairs[i]!.reduce((sum, p) => sum + (p?.rows[row] ?? 0), 0));
      if (who.length > 1) steps.push({ kind: 'watch', row, who, nets, change: none });
    }
    const amount = playing ? mine.bonuses[row] : 0;
    if (amount) steps.push({ kind: 'your-bonus', row, amount, change: each(() => amount) });
    const amounts = players.map((i) => (i === me ? 0 : result.players[i]!.bonuses[row]));
    if (amounts.some(Boolean)) steps.push({ kind: 'their-bonuses', row, amounts, change: each((i) => 0 - amounts[i]!) });
    steps.push({ kind: 'row-end', row, change: none });
  }

  const lost = compared.filter((i) => pair(i)!.scoop < 0), won = compared.filter((i) => pair(i)!.scoop > 0);
  if (lost.length) steps.push({ kind: 'scooped', who: lost, change: each((i) => Math.min(0, pair(i)!.scoop)) });
  if (won.length) {
    const inRound = others.filter((i) => pair(i));
    steps.push({ kind: 'scoop', who: won, all: won.length > 1 && won.length === inRound.length, change: each((i) => Math.max(0, pair(i)!.scoop)) });
  }
  steps.push({ kind: 'end', change: none });
  return steps;
}

export const sum = (ns: readonly number[]): number => ns.reduce((a, b) => a + b, 0);
