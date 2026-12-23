/** Lowest to highest. */
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'] as const;
export const SUITS = ['s', 'h', 'd', 'c'] as const;

export type Rank = (typeof RANKS)[number];
export type Suit = (typeof SUITS)[number];
/** Rank then suit: 'As', 'Td', '2c'. */
export type Card = `${Rank}${Suit}`;

/** All 52 cards, in a fixed order. */
export const DECK: readonly Card[] = SUITS.flatMap((s) => RANKS.map((r): Card => `${r}${s}`));

const known: ReadonlySet<unknown> = new Set(DECK);

export const isCard = (value: unknown): value is Card => known.has(value);
export const rankOf = (card: Card): Rank => card[0] as Rank;
export const suitOf = (card: Card): Suit => card[1] as Suit;
/** 2 to 14, where 14 is the ace. */
export const valueOf = (card: Card): number => RANKS.indexOf(rankOf(card)) + 2;

/** 'As Kd 2c' to cards. Throws on anything that is not a card. */
export function parseCards(text: string): Card[] {
  return text.split(/\s+/).filter(Boolean).map((part) => {
    if (!isCard(part)) throw new Error(`Not a card: ${part}`);
    return part;
  });
}
