import type { Card } from 'poker-hands';
import { emptySpots, marksFor, SLEEVE, SWAPS, type Special, type SpecialMode } from '@scoop/rules';
import { deal, isFouled, isLast, lengthOf, totalOf, type Run, type Sleeve } from './run.ts';

/**
 * What can be done with special cards, as in run.ts: no screen or storage, and everything returns a new run.
 * Whatever chance decides comes in from outside, and is part of the run before anyone sees it.
 */

/** What a tap on a held card can lead to now. The rest says when a card does work. */
export type Use = 'swap' | 'play' | 'again'
  /** In a hand, after a foul, after any result, in the next hand, or no more in this run. */
  | 'at-table' | 'after-foul' | 'after-result' | 'next-hand' | 'too-late';
export function useOf(run: Run, card: Special): Use {
  const { deal: at, done, sleeve } = run, more = done.length + (at ? 1 : 0) < lengthOf(run.mode);
  if (card === 'look') return at ? 'after-result' : 'again';
  if (card === 'doubt') return !at && isFouled(done.at(-1)!) ? 'again' : 'after-foul';
  if (!at) return more ? 'at-table' : 'too-late';
  if (SWAPS[card]) return 'swap';
  if (card === 'more') return !more ? 'too-late' : sleeve!.more ? 'next-hand' : 'play';
  return !at.double && at.boards[0]!.every((c) => c === null) ? 'play' : more ? 'next-hand' : 'too-late';
}
const change = (run: Run, sleeve: Partial<Sleeve>, more: Partial<Run> = {}): Run => ({ ...run, ...more, sleeve: { ...run.sleeve!, ...sleeve, step: run.sleeve!.step + 1 } });
const without = (held: readonly Special[], at: number): Special[] => held.filter((_, i) => i !== at);
const can = (run: Run, at: number, use: Use): Special | null => { const card = run.sleeve?.held[at]; return card && !run.sleeve!.win && !run.over && useOf(run, card) === use ? card : null; };

/** How many cards this one swaps at most. */
export const swapsOf = (card: Special): number => SWAPS[card] ?? 0;
/** These cards go and `fresh` ones come where they were, on the table and in the hand. The hand is no longer sorted. */
export function swap(run: Run, dealId: string, at: number, cards: readonly Card[], fresh: readonly Card[]): Run {
  const card = can(run, at, 'swap'), now = run.deal;
  if (!card || now?.id !== dealId || !cards.length || cards.length > swapsOf(card) || new Set(cards).size !== cards.length || !cards.every((c) => now.dealt.includes(c))) return run;
  if (fresh.length !== cards.length || new Set(fresh).size !== fresh.length || fresh.some((c) => now.dealt.includes(c) || now.out?.includes(c))) return run;
  const to = <T extends Card | null>(c: T): T | Card => { const i = cards.indexOf(c!); return i < 0 ? c : fresh[i]!; };
  return change(run, { held: without(run.sleeve!.held, at) }, {
    deal: { ...now, dealt: now.dealt.map(to), boards: now.boards.map((b) => b.map(to)), out: [...(now.out ?? []), ...cards], ...(now.hand && { hand: { cards: now.hand.cards.map(to), sort: null } }) },
  });
}
/** Two more, or Double or nothing. */
export function play(run: Run, dealId: string, at: number): Run {
  const card = can(run, at, 'play');
  if (!card || run.deal?.id !== dealId) return run;
  const held = without(run.sleeve!.held, at);
  return card === 'more' ? change(run, { held, more: true }) : change(run, { held }, { deal: { ...run.deal, double: true } });
}
/** The same cards back in the hand, those that were swapped in among them. The result is gone, and the next one counts. */
export function tryAgain(run: Run, at: number): Run {
  const last = run.done.at(-1);
  if (!last || !can(run, at, 'again')) return run;
  const { id, dealt, out, double } = last;
  return change(run, { held: without(run.sleeve!.held, at) }, {
    done: run.done.slice(0, -1), bestRunBefore: null,
    deal: { id, dealt, boards: [emptySpots()], again: (last.again ?? 0) + 1, ...(out && { out }), ...(double && { double }) },
  });
}

export interface Chance { offer(): (Special | null)[]; shuffled(): readonly Card[] }
/** On to the next hand, or first to the cards of a mark that was passed. One mark after the other. */
export function goOn(run: Run, chance: Chance): Run {
  const { sleeve } = run;
  if (!sleeve || run.deal || sleeve.win || isLast(run)) return run;
  const mark = marksFor(run.mode as SpecialMode, run.cards)[sleeve.passed];
  return mark !== undefined && totalOf(run) >= mark ? change(run, { passed: sleeve.passed + 1, win: { offered: chance.offer(), picked: null } }) : deal(run, chance.shuffled());
}
/** Turns one over. There is no other try. */
export function pick(run: Run, at: number): Run {
  const win = run.sleeve?.win;
  return win && win.picked === null && at in win.offered ? change(run, { win: { ...win, picked: at } }) : run;
}
/** What was picked, once it was. null for a blank. */
export const pickedOf = ({ win }: Sleeve): Special | null => (win?.picked == null ? null : win.offered[win.picked]!);
/** You hold as many as you can, and won one more. */
export const mustThrow = (sleeve: Sleeve): boolean => pickedOf(sleeve) !== null && sleeve.held.length >= SLEEVE.held;
/** The picked card goes into the corner, and the game goes on. With a full hand one has to go: `away` counts through the held ones and then the new one. */
export function keep(run: Run, away: number | null, chance: Chance): Run {
  const { sleeve } = run, card = sleeve && pickedOf(sleeve);
  if (!sleeve?.win || sleeve.win.picked === null) return run;
  let held = card ? [...sleeve.held, card] : sleeve.held;
  if (mustThrow(sleeve)) {
    if (away === null || !(away in held)) return run;
    held = without(held, away);
  }
  return goOn(change(run, { held, win: null }), chance);
}
/** Cards that nobody may get again in this hand. */
export const seenIn = ({ deal: at }: Run): Card[] => [...(at?.dealt ?? []), ...(at?.out ?? [])];
/** For the table: a hand that is tried again is dealt again. */
export const tableId = ({ deal: at }: Run): string => (at?.again ? `${at.id} ${at.again}` : (at?.id ?? ''));
