import { describe, expect, it } from 'vitest';
import { compareHands, DECK, evaluate, HAND_KINDS, isCard, makingCards, parseCards, shuffle, sortHand } from '../src/index.ts';

const p = parseCards;

describe('evaluate', () => {
  it.each([
    ['As Kd 9c 5h 2s', 'high-card'],
    ['As Ad 9c 5h 2s', 'pair'],
    ['As Ad 9c 9h 2s', 'two-pairs'],
    ['As Ad Ac 9h 2s', 'three-of-a-kind'],
    ['9s Td Jc Qh Ks', 'straight'],
    ['As 2d 3c 4h 5s', 'straight'],
    ['As Js 9s 5s 2s', 'flush'],
    ['As Ad Ac 9h 9s', 'full-house'],
    ['As Ad Ac Ah 9s', 'four-of-a-kind'],
    ['9s Ts Js Qs Ks', 'straight-flush'],
    ['As Kd Qc', 'high-card'],
    ['As Ks Qs', 'high-card'],
    ['2s 2d Qc', 'pair'],
    ['2s 2d 2c', 'three-of-a-kind'],
  ])('%s is %s', (cards, kind) => expect(evaluate(p(cards)).kind).toBe(kind));

  it('does not wrap a straight around the ace', () => expect(evaluate(p('Qs Kd Ac 2h 3s')).kind).toBe('high-card'));
  it('knows a royal flush', () => {
    expect(evaluate(p('As Ks Qs Js Ts')).royal).toBe(true);
    expect(evaluate(p('9s Ts Js Qs Ks')).royal).toBe(false);
    expect(evaluate(p('As 2s 3s 4s 5s')).royal).toBe(false);
    expect(evaluate(p('As Kd Qs Js Ts')).royal).toBe(false);
  });
  it('refuses bad hands', () => {
    expect(() => evaluate([])).toThrow();
    expect(() => evaluate(p('As As'))).toThrow();
    expect(() => evaluate(p('As Ks Qs Js Ts 9s'))).toThrow();
  });

  it('counts every five-card hand', () => {
    // The known number of each hand in a 52-card deck.
    const seen = new Map<string, number>();
    let royals = 0;
    for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++) for (let c = b + 1; c < 50; c++) for (let d = c + 1; d < 51; d++) for (let e = d + 1; e < 52; e++) {
      const h = evaluate([DECK[a]!, DECK[b]!, DECK[c]!, DECK[d]!, DECK[e]!]);
      seen.set(h.kind, (seen.get(h.kind) ?? 0) + 1);
      if (h.royal) royals++;
    }
    expect(HAND_KINDS.map((k) => seen.get(k))).toEqual([1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40]);
    expect(royals).toBe(4);
  }, 120_000);
});

describe('compareHands', () => {
  it.each([
    ['As Ad 3c 4h 6s', 'Ks Kd Qc Jh 9s'],
    ['As Ad Kc 4h 6s', 'Ah Ac Qc Jh 9s'],
    ['2s 3d 4c 5h 6s', 'As 2d 3c 4h 5s'],
    ['3s 3d 3c 2h 2s', '2c 2d 2h As Ad'],
    ['As Ad Kc', 'Ah Ac Qc'],
    ['2s 2d 3c', 'As Kd Qc Jh 9s'],
  ])('%s beats %s', (a, b) => {
    expect(compareHands(p(a), p(b))).toBeGreaterThan(0);
    expect(compareHands(p(b), p(a))).toBeLessThan(0);
  });
  it('ignores suits', () => expect(compareHands(p('As Ks 9s 5s 2s'), p('Ah Kh 9h 5h 2h'))).toBe(0));
});

describe('laying out', () => {
  it('finds the cards that make the hand', () => {
    expect(makingCards(p('9s 2d 9c'))).toEqual(p('9s 9c'));
    expect(makingCards(p('9s Ad 3c'))).toEqual(p('Ad'));
    expect(makingCards(p('9s 9d 2c 2h As'))).toEqual(p('9s 9d 2c 2h'));
    expect(makingCards(p('9s 2d 2c 2h As'))).toEqual(p('2d 2c 2h'));
    expect(makingCards(p('As 2d 3c 4h 5s'))).toHaveLength(5);
  });
  it('sorts groups first', () => {
    expect(sortHand(p('2s Ad 9c 2h Ks'))).toEqual(p('2s 2h Ad Ks 9c'));
    expect(sortHand(p('As 3d 2c 5h 4s'))).toEqual(p('5h 4s 3d 2c As'));
  });
});

describe('cards', () => {
  it('has 52 different cards', () => expect(new Set(DECK).size).toBe(52));
  it('knows what a card is', () => {
    expect(isCard('Td')).toBe(true);
    for (const x of ['10d', 'td', '', null, 3, {}]) expect(isCard(x)).toBe(false);
    expect(() => p('As Xx')).toThrow();
  });
  it('shuffles without losing cards', () => {
    const s = shuffle(DECK);
    expect([...s].sort()).toEqual([...DECK].sort());
    expect(s).not.toEqual(DECK);
    expect(shuffle([1, 2, 3], () => 0)).toEqual([2, 3, 1]);
  });
});
