import type { SeatView, Showdown } from '@scoop/protocol';
import { compareHands } from 'poker-hands';
import { handName, text } from '../../text/index.ts';
import type { Step } from './script.ts';

/** What a screen reader says for a step, or '' for nothing. Rows are said once, when everything about them is known. */
export function say(step: Step, steps: readonly Step[], showdown: Showdown, me: number, names: readonly string[]): string {
  const t = text.showdown.say, { result, rows, before } = showdown, others = names.map((_, i) => i).filter((i) => i !== me);
  switch (step.kind) {
    case 'your-foul': return `${step.late ? t.youLate : t.youFoul(foulReason(showdown, me))} ${t.points(total(step))}`;
    case 'fouls': return step.who.map((i) => (result.players[i]!.status === 'foul' ? t.foul : t.late)(names[i]!)).join(' ') + (total(step) ? ` ${t.points(total(step))}` : '');
    case 'row-end': {
      const hand = (i: number) => {
        const cards = rows[i]?.[step.row], bonus = result.players[i]!.bonuses[step.row];
        return cards ? t.hand(names[i]!, handName(cards), bonus) : '';
      };
      const points = steps.reduce((sum, s) => sum + ('row' in s && s.row === step.row ? total(s) : 0), 0);
      const playing = me >= 0 && result.players[me]!.status !== 'sat-out';
      return [`${text.cards.rows[step.row]}.`, ...(me >= 0 ? [hand(me)] : []), ...others.map(hand), playing ? t.points(points) : ''].filter(Boolean).join(' ');
    }
    case 'scooped': return `${t.scooped(list(step.who.map((i) => names[i]!)))} ${t.points(total(step))}`;
    case 'scoop': return `${step.all ? t.wholeTable : t.scoop(list(step.who.map((i) => names[i]!)))} ${t.points(total(step))}`;
    case 'end': {
      const mine = result.players[me];
      if (mine && mine.status !== 'sat-out') return t.end(mine.points, before[me]! + mine.points);
      return [t.youSatOut, ...others.filter((i) => result.players[i]!.status !== 'sat-out').map((i) => t.theirEnd(names[i]!, result.players[i]!.points))].join(' ');
    }
    default: return '';
  }
}

/** The row that beats the one below it. Only for a hand the server called a foul. null when the cards were not all placed. */
export function wrongRow({ rows }: Showdown, player: number): 0 | 1 | null {
  const r = rows[player];
  return r ? (compareHands(r[0], r[1]) > 0 ? 0 : 1) : null;
}
export function foulReason(showdown: Showdown, player: number): string {
  if (!showdown.rows[player] && showdown.result.players[player]?.status === 'foul') return text.open.gaveUp;
  const row = wrongRow(showdown, player), t = text.showdown;
  return row === null ? t.notPlaced : row === 0 ? t.topBeatsMiddle : t.middleBeatsBottom;
}

export const namesOf = (showdown: Showdown, seats: readonly SeatView[], me: number): string[] =>
  showdown.seats.map((seat, i) => (i === me ? text.common.you : (seats.find((s) => s.seat === seat)?.name ?? '')));

const total = (step: Step): number => step.change.reduce((a, b) => a + b, 0);
const list = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${text.showdown.say.and} ${names.at(-1)}`);
