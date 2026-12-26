import { DECK, type Card } from 'poker-hands';
import { describe, expect, it } from 'vitest';
import { drawNew, offer, RARITY, SLEEVE, SPECIAL_MODES, SPECIALS, specialsFor, withMore } from '../src/index.ts';

describe('what lies face down', () => {
  it('is always one blank and two different cards, and the blank can be anywhere', () => {
    const blankAt = [0, 0, 0], N = 6000;
    for (let i = 0; i < N; i++) {
      const cards = offer('sleeve', 15), real = cards.filter((c) => c !== null);
      expect([cards.length, real.length, new Set(real).size]).toEqual([3, 2, 2]);
      blankAt[cards.indexOf(null)]!++;
    }
    for (const n of blankAt) expect(Math.abs(n - N / 3)).toBeLessThan(N / 20);
  });
  it('is rarer for a rarer card, and every card comes up', () => {
    const count = Object.fromEntries(SPECIALS.map((s) => [s, 0]));
    for (let i = 0; i < 8000; i++) for (const c of offer('sleeve', 13)) if (c) count[c]!++;
    const of = (r: string) => Math.min(...SPECIALS.filter((s) => RARITY[s] === r).map((s) => count[s]!));
    expect(of('rare')).toBeGreaterThan(500);
    expect(of('medium')).toBeGreaterThan(Math.max(...SPECIALS.filter((s) => RARITY[s] === 'rare').map((s) => count[s]!)));
    expect(of('common')).toBeGreaterThan(Math.max(...SPECIALS.filter((s) => RARITY[s] === 'medium').map((s) => count[s]!)));
  });
  it('has nothing in it that would do nothing: with 17 cards there are no more to get', () => {
    expect([withMore(13), withMore(15), withMore(17)]).toEqual([15, 17, 17]);
    expect(specialsFor('sleeve', 15)).toContain('more');
    expect(specialsFor('sleeve', 17)).not.toContain('more');
  });
});

it('new cards come from the rest of the deck', () => {
  const seen = DECK.slice(0, 20) as Card[];
  for (let i = 0; i < 200; i++) { const fresh = drawNew(5, seen); expect(new Set([...seen, ...fresh]).size).toBe(25); }
  for (const mode of SPECIAL_MODES) for (const marks of Object.values(SLEEVE.marks[mode])) expect(marks).toEqual([...marks].sort((a, b) => a - b));
});
