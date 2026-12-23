import type { Spots } from '@scoop/rules';
import { evaluate, type Card } from 'poker-hands';

/** A hand that never fouls, for tests: the best five at the bottom, then the best five of the rest, then any three. */
export function legalHand(dealt: readonly Card[]): Spots {
  const bottom = bestFive(dealt), rest = dealt.filter((c) => !bottom.includes(c));
  const middle = bestFive(rest);
  return [...rest.filter((c) => !middle.includes(c)).slice(0, 3), ...middle, ...bottom];
}

function bestFive(cards: readonly Card[], from = 0, picked: Card[] = []): Card[] {
  if (picked.length === 5) return picked;
  let best: Card[] = [];
  for (let i = from; i <= cards.length - (5 - picked.length); i++) {
    const five = bestFive(cards, i + 1, [...picked, cards[i]!]);
    if (!best.length || evaluate(five).score > evaluate(best).score) best = five;
  }
  return best;
}
