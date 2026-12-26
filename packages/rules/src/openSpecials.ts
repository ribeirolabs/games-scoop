import type { Card } from 'poker-hands';
import { dealtIn, turnNow, type Turn, type TurnNow } from './open.ts';
import { placedCount, type Spots } from './rows.ts';

/**
 * The special cards of open face, on a hand between its first card and its last. Only what each one does to the cards: who
 * holds it and what is saved is for the game. Each returns the hand as it is after, or null when the card does not work now.
 * None works in Fantasyland, where there is only one turn.
 */
export interface OpenHandNow {
  /** Every card of the hand in the order they come, those not seen yet too. Those of an extra turn are there once it began. */
  dealt: readonly Card[];
  /** The board, with the cards of this turn that lie on it for now. */
  spots: Spots;
  /** From 0. */
  turn: number;
  /** What Lost and found took back. */
  moves: readonly Move[];
}
/** A card that one turn left out and that came to another. It lies in `dealt` among the cards of that one, unless it burned there. */
export interface Move { card: Card; from: number; to: number }

/** The turns, with the cards that changed turn. How many go down in each stays the same. */
export const planAfter = (plan: readonly Turn[], moves: readonly Move[]): Turn[] =>
  plan.map((t, i) => ({ ...t, deal: t.deal + moves.filter((m) => m.to === i).length - moves.filter((m) => m.from === i).length }));

const cardsOf = ({ dealt, moves }: OpenHandNow, plan: readonly Turn[], turn: number): readonly Card[] => {
  const all = planAfter(plan, moves);
  return dealt.slice(dealtIn(all, 0, turn), dealtIn(all, 0, turn + 1));
};
const without = (spots: Spots, cards: readonly Card[]): Spots => spots.map((c) => (c && cards.includes(c) ? null : c));
/** The board as the turn found it. */
const boardBefore = (at: OpenHandNow, plan: readonly Turn[]): Spots => without(at.spots, cardsOf(at, plan, at.turn));
/** What this turn asks. */
export const turnOf = (at: OpenHandNow, plan: readonly Turn[]): TurnNow =>
  turnNow(planAfter(plan, at.moves), at.turn, placedCount(boardBefore(at, plan)), cardsOf(at, plan, at.turn));

/** Slip: a card set in an earlier turn goes to a free spot. */
export function slip(at: OpenHandNow, plan: readonly Turn[], card: Card, spot: number): OpenHandNow | null {
  const from = boardBefore(at, plan).indexOf(card);
  if (from < 0 || at.spots[spot] !== null) return null;
  const spots = [...at.spots];
  spots[spot] = card;
  spots[from] = null;
  return { ...at, spots };
}

/** What earlier turns left out, in the order it came. Cards that burned are gone. */
export const leftOut = (at: OpenHandNow, plan: readonly Turn[]): Card[] =>
  at.dealt.slice(0, dealtIn(planAfter(plan, at.moves), 0, at.turn)).filter((c) => !at.spots.includes(c));
/** Lost and found: one of those joins this turn. As many go down as before, so one more is left out. */
export function takeBack(at: OpenHandNow, plan: readonly Turn[], card: Card): OpenHandNow | null {
  if (!leftOut(at, plan).includes(card)) return null;
  const from = plan.findIndex((_, i) => cardsOf(at, plan, i).includes(card));
  return shift(at, plan, { card, from, to: at.turn }, [...at.moves, { card, from, to: at.turn }]);
}
/** Takes a card out of its turn and puts it last in another. */
function shift(at: OpenHandNow, plan: readonly Turn[], { card, from, to }: Move, moves: readonly Move[]): OpenHandNow {
  const turns = plan.map((_, i) => cardsOf(at, plan, i).filter((c) => i !== from || c !== card));
  turns[to]!.push(card);
  return { ...at, dealt: turns.flat(), moves };
}

/** Fresh deal: all cards of this turn burn, and `fresh` ones come. Those already placed count too. The caller keeps the burned ones, `burned`, from coming back. */
export function freshDeal(at: OpenHandNow, plan: readonly Turn[], fresh: readonly Card[]): { at: OpenHandNow; burned: Card[] } | null {
  const now = cardsOf(at, plan, at.turn);
  if (plan.length < 2 || fresh.length !== now.length || new Set(fresh).size !== fresh.length || fresh.some((c) => at.dealt.includes(c))) return null;
  return { at: { ...at, dealt: at.dealt.map((c) => (now.includes(c) ? fresh[now.indexOf(c)]! : c)), spots: without(at.spots, now) }, burned: [...now] };
}

/**
 * Rewind: the turn before this one is played again, with the card it left out. The cards just seen come after it, the same
 * ones. A card that Lost and found took from that very turn goes back to it, because it is in the hand again.
 */
export function rewind(at: OpenHandNow, plan: readonly Turn[]): OpenHandNow | null {
  if (at.turn < 1) return null;
  const turn = at.turn - 1;
  let back: OpenHandNow = { ...at, spots: boardBefore(at, plan) };
  // One that burned since is gone for good, and its turn has a card less.
  for (const move of at.moves.filter(({ card, from }) => from === turn && at.dealt.includes(card))) back = shift(back, plan, { ...move, from: move.to, to: move.from }, back.moves.filter((m) => m !== move));
  return { ...back, spots: without(back.spots, cardsOf(back, plan, turn)), turn };
}
