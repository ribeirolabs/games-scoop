import type { ClientMessage, OpenHand, SeatIndex } from '@scoop/protocol';
import {
  dealtIn, earnsFantasy, emptySpots, FANTASY_TURNS, finishTurn, isLegalTurn, openForm, placedCount, SPOT_COUNT, turnNow, turnsIn, turnsOf, type Entry, type OpenForm, type Spots, type Turn, type TurnNow,
} from '@scoop/rules';
import type { Card } from 'poker-hands';
import type { Hand, Seat, Table } from './table.ts';

/**
 * Open face at a table: one after the other, starting left of the dealer. The rest of a match is the same as ever.
 *
 * Every card of the round is dealt when it starts, and `cards` holds them all. The hand's `dealt` is what its owner may
 * know: their board, and in their turn the cards that came with it. So a card of a later turn is on no screen, not even
 * its owner's, and a discard is gone from everywhere the moment the turn is over.
 */
export interface OpenPart {
  form: OpenForm;
  fantasy: boolean;
  /** All of this round, in the order they come, with those of an extra turn that may not be needed. Never sent. */
  cards: Card[];
  /** Turns behind them. */
  turn: number;
  /** The board as last set. Everyone sees it, except in Fantasyland, where it stays empty. */
  before: Spots;
  gaveUp?: boolean;
}
const SECOND = 1000;

const planOf = (o: OpenPart): readonly Turn[] => turnsOf(o.form, o.fantasy);
const cardsNow = (o: OpenPart): Card[] => o.cards.slice(dealtIn(planOf(o), 0, o.turn), dealtIn(planOf(o), 0, o.turn + 1));
const nowOf = (o: OpenPart): TurnNow => turnNow(planOf(o), o.turn, placedCount(o.before), cardsNow(o));
const onBoard = (spots: Spots): Card[] => spots.filter((c) => c !== null);

export function dealOpen(t: Table, deck: Card[]): void {
  const players = t.seats.filter((s) => !s.away), form = openForm(players.length);
  // The host deals first, then the next player round the table.
  const last = t.dealer;
  t.dealer = (last === undefined ? players.find((s) => s.seat === t.owner) : players.find((s) => s.seat > last))?.seat ?? players[0]!.seat;
  t.turn = null;
  t.deals = (t.deals ?? 0) + 1;
  for (const s of t.seats) {
    if (s.away) { s.hand = null; continue; }
    const fantasy = !!s.fantasy, open: OpenPart = { form, fantasy, cards: deck.splice(0, dealtIn(turnsOf(form, fantasy))), turn: 0, before: emptySpots() };
    s.fantasy = false;
    // Fantasyland is one hand on its own, next to everyone's turns.
    s.hand = { dealt: fantasy ? [...open.cards] : [], spots: emptySpots(), set: false, open };
  }
}

/** Left of the dealer first, the dealer last. */
const after = (t: Table, seat: SeatIndex): number => (seat - t.dealer! + 7) % 8;
/** Takes turns, and is not done. */
const waits = (s: Seat): boolean => !!s.hand?.open && !s.away && !s.hand.set && !s.hand.open.fantasy;

/** Gives the turn to whoever has had the fewest, or to nobody. Then only Fantasyland is left, with a last bit of time. */
export function nextTurn(t: Table, now: number): void {
  const next = t.seats.filter(waits).sort((a, b) => a.hand!.open!.turn - b.hand!.open!.turn || after(t, a.seat) - after(t, b.seat))[0];
  t.turn = next?.seat ?? null;
  t.deadline = now + t.settings.turn * (next ? 1 : FANTASY_TURNS) * SECOND;
  if (!next) return;
  const hand = next.hand!, open = hand.open!;
  hand.dealt = [...onBoard(open.before), ...cardsNow(open)];
  hand.spots = [...open.before];
}

/** `turn`: their turn is over. `quiet`: nothing anyone else would notice. */
export function arrangeOpen(t: Table, me: Seat, m: Extract<ClientMessage, { type: 'arrange' | 'set' }>): 'turn' | 'tell' | 'quiet' | 'refused' {
  const hand = me.hand!, open = hand.open!;
  // Late ones are normal when a clock ends. Nothing to complain about.
  if ((m.turn ?? 0) !== open.turn || hand.set || (!open.fantasy && t.turn !== me.seat)) return 'quiet';
  const done = m.type === 'set';
  if (!isLegalTurn(m.spots, open.before, nowOf(open), done)) return 'refused';
  const placed = placedCount(hand.spots);
  hand.spots = m.spots;
  if (open.fantasy) {
    hand.set = done;
    return done || placedCount(m.spots) !== placed ? 'tell' : 'quiet';
  }
  if (!done) return 'quiet';
  endTurn(hand);
  return 'turn';
}
/** What is on the board stays. What is not was discarded, and nobody hears of it again. */
function endTurn(hand: Hand): void {
  const open = hand.open!;
  open.before = [...hand.spots];
  open.turn++;
  hand.dealt = onBoard(open.before);
  hand.set = placedCount(open.before) === SPOT_COUNT;
}

/** Over, as a foul. What was set stays in sight, and the rest is gone. */
export function giveUp(hand: Hand): void {
  const open = hand.open!;
  open.gaveUp = hand.set = true;
  hand.spots = [...open.before];
  hand.dealt = onBoard(open.before);
}

/** The clock ended: the turn is finished for whoever had it, or for everyone still in Fantasyland. */
export function runOut(t: Table): void {
  for (const s of t.seats) {
    const { hand } = s, open = hand?.open;
    if (!hand || !open || hand.set || s.away || (t.turn === null ? !open.fantasy : s.seat !== t.turn)) continue;
    hand.spots = finishTurn(hand.spots, nowOf(open));
    if (open.fantasy) hand.set = true;
    else endTurn(hand);
  }
}

/** Who goes to Fantasyland for the next round. Nobody after the last one. */
export function nextHands(t: Table, dealt: readonly Seat[], entries: readonly Entry[]): SeatIndex[] {
  if (t.round >= t.settings.rounds) return [];
  dealt.forEach((s, i) => { const e = entries[i]!; s.fantasy = e.status === 'played' && earnsFantasy(e.rows, s.hand!.open!.fantasy); });
  return dealt.filter((s) => s.fantasy).map((s) => s.seat);
}

// ---- What may be seen

/** The board everyone sees. Only cards that are set for good, and none of Fantasyland. */
export const openBoard = (open: OpenPart): Spots => [...open.before];
/** For its owner. */
export function openHand(open: OpenPart): OpenHand {
  // Once all 13 are down it stays at the last turn there was.
  const plan = planOf(open), placed = placedCount(open.before), turn = placed === SPOT_COUNT ? open.turn - 1 : open.turn, { place, least } = turnNow(plan, turn, placed, []);
  return { turn, turns: placed === SPOT_COUNT ? open.turn : turnsIn(plan, turn, placed), place, least, fixed: onBoard(open.before) };
}
