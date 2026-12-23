import { suitOf, valueOf, type Card } from './cards.ts';

/** Weakest to strongest. The position in this list is the hand's strength. */
export const HAND_KINDS = [
  'high-card',
  'pair',
  'two-pairs',
  'three-of-a-kind',
  'straight',
  'flush',
  'full-house',
  'four-of-a-kind',
  'straight-flush',
] as const;
export type HandKind = (typeof HAND_KINDS)[number];

export interface Hand {
  kind: HandKind;
  /** One number per hand. Higher wins, equal ties. Suits never count. */
  score: number;
  /** Card values that decide ties, most important first. A-2-3-4-5 gives [5, 4, 3, 2, 1]. */
  values: number[];
  /** Ten to ace, one suit. Its kind is still 'straight-flush'. */
  royal: boolean;
}

/**
 * What a hand of 1 to 5 cards is worth.
 * Straights and flushes need five cards, so three cards are only ever a high card, a pair or three of a kind.
 * A-2-3-4-5 is the lowest straight.
 */
export function evaluate(cards: readonly Card[]): Hand {
  if (cards.length < 1 || cards.length > 5) throw new RangeError(`A hand is 1 to 5 cards, got ${cards.length}`);
  if (new Set(cards).size !== cards.length) throw new Error(`Same card twice: ${cards.join(' ')}`);

  const groups = groupByValue(cards);
  let values = groups.map((g) => g.value);
  const first = groups[0]!.count;
  const second = groups[1]?.count ?? 0;

  let kind: HandKind = 'high-card';
  if (first === 4) kind = 'four-of-a-kind';
  else if (first === 3) kind = second === 2 ? 'full-house' : 'three-of-a-kind';
  else if (first === 2) kind = second === 2 ? 'two-pairs' : 'pair';
  else if (cards.length === 5) {
    const flush = cards.every((c) => suitOf(c) === suitOf(cards[0]!));
    const wheel = values.join() === '14,5,4,3,2';
    const straight = wheel || values[0]! - values[4]! === 4;
    if (wheel) values = [5, 4, 3, 2, 1];
    if (straight && flush) kind = 'straight-flush';
    else if (flush) kind = 'flush';
    else if (straight) kind = 'straight';
  }

  let score = HAND_KINDS.indexOf(kind);
  for (let i = 0; i < 5; i++) score = score * 15 + (values[i] ?? 0);
  return { kind, score, values, royal: kind === 'straight-flush' && values[0] === 14 };
}

/** Above 0 when `a` wins, below 0 when `b` wins, 0 for a tie. Hands may differ in size. */
export const compareHands = (a: readonly Card[], b: readonly Card[]): number => evaluate(a).score - evaluate(b).score;

/** The cards that make the hand: the pair and not its kickers, all five of a straight. In the order given. */
export function makingCards(cards: readonly Card[]): Card[] {
  const { kind, values } = evaluate(cards);
  if (kind === 'high-card') return cards.filter((c) => valueOf(c) === values[0]);
  if (kind === 'straight' || kind === 'flush' || kind === 'full-house' || kind === 'straight-flush') return [...cards];
  const counts = countValues(cards);
  return cards.filter((c) => counts.get(valueOf(c))! > 1);
}

/** The usual way to lay a hand out: biggest group first, then high to low. The ace of A-2-3-4-5 goes last. */
export function sortHand(cards: readonly Card[]): Card[] {
  const { values } = evaluate(cards);
  const place = (c: Card) => {
    const at = values.indexOf(valueOf(c));
    return at < 0 ? values.length : at;
  };
  return [...cards].sort((a, b) => place(a) - place(b));
}

function countValues(cards: readonly Card[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const c of cards) counts.set(valueOf(c), (counts.get(valueOf(c)) ?? 0) + 1);
  return counts;
}

function groupByValue(cards: readonly Card[]): { value: number; count: number }[] {
  return [...countValues(cards)]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || b.value - a.value);
}
