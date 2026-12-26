import { DECK, shuffle } from 'poker-hands';
import { emptySpots } from '@scoop/rules';
import { describe, expect, it } from 'vitest';
import { cleanPlayerCode, codeFromPath, endKey, further, isPlayerCode, LIMITS, merge, newPlayerCode, news, NOTHING, playerPath, readRun, readSave, showCode, type OpenRun, type Run, type Save } from '../src/index.ts';

/** Repeatable. */
function dice(seed: number) {
  return (below: number) => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return Math.floor((seed / 2 ** 31) * below);
  };
}
const run = (id: string, played: number, dealt = true, d = dice(1)): Run => {
  const hand = () => shuffle(DECK, d).slice(0, 15);
  return {
    version: 1, id, mode: 'one', cards: 15, bestRunBefore: null, over: false,
    done: Array.from({ length: played }, (_, i) => { const cards = hand(); return { id: `${id}-${i + 1}`, dealt: cards, boards: [{ spots: cards.slice(0, 13), status: 'played', bonuses: [0, 0, 2], points: 2 }], points: 2, bestBefore: null }; }),
    deal: dealt ? { id: `${id}-${played + 1}`, dealt: hand(), boards: [emptySpots()] } : null,
  };
};
const some = (more: Partial<Save>): Save => ({ ...NOTHING, ...more });
/** Anything two devices could come up with, from few enough names and times that they clash all the time. */
function anySave(d: ReturnType<typeof dice>): Save {
  const pick = <T,>(names: string[], one: () => T) => Object.fromEntries(names.filter(() => d(2)).map((name) => [name, one()]));
  const ids = ['a', 'b', 'c'];
  return {
    set: pick(['name', 'back', 'place'], () => ({ at: d(3), value: `v${d(3)}` })),
    hands: { ...pick(['aaaaaaaa', 'bbbbbbbb', 'cccccccc'], () => d(3)), ...pick(ids.map(endKey), () => 0) },
    told: pick(['back', 'room'], () => 1 + d(3)),
    solo: { resets: d(2), best: pick(['13.one.hand', '15.one.run'], () => d(4)), last: pick(['13', '15'], () => ({ at: d(3), value: d(3) })) },
    runs: Object.fromEntries(ids.filter(() => d(2)).map((id) => [id, { at: d(3), run: run(id, d(3), !!d(2), dice(d(3))) }])),
  };
}

describe('two copies become one', () => {
  it('the same in any order, and however often', () => {
    const d = dice(7);
    for (let i = 0; i < 3000; i++) {
      const [a, b, c] = [anySave(d), anySave(d), anySave(d)], ab = merge(a, b);
      expect(merge(b, a)).toEqual(ab);
      expect(merge(merge(b, c), a)).toEqual(merge(ab, c));
      expect(merge(ab, b)).toEqual(ab);
      expect(merge(ab, ab)).toEqual(ab);
    }
  });
  it('sending only the news is as good as sending everything', () => {
    const d = dice(9);
    for (let i = 0; i < 3000; i++) {
      const a = merge(NOTHING, anySave(d)), b = merge(NOTHING, anySave(d)), sent = news(a, b), all = merge(a, b);
      expect(sent ? merge(b, sent) : b).toEqual(all);
      expect(news(a, all)).toBeNull();
      expect(news(b, all)).toBeNull();
    }
  });
  it('changes nothing it was given', () => {
    const d = dice(3), a = anySave(d), b = anySave(d), before = JSON.stringify([a, b]);
    merge(a, b);
    expect(JSON.stringify([a, b])).toBe(before);
  });

  it('experience: every hand once', () => {
    expect(merge(some({ hands: { aaaaaaaa: 20, bbbbbbbb: 15 } }), some({ hands: { bbbbbbbb: 15, cccccccc: 10 } })).hands).toEqual({ aaaaaaaa: 20, bbbbbbbb: 15, cccccccc: 10 });
  });
  it('unlocks shown: one mark for each kind, and a copy that knows of fewer kinds takes none back', () => {
    const old = some({ told: { back: 9 } }), full = some({ told: { back: 7, room: 8 } });
    expect(merge(full, old).told).toEqual({ back: 9, room: 8 });
    expect(merge(old, full).told).toEqual({ back: 9, room: 8 });
  });
  it('records: the best wins, until a reset, and then the old ones stay gone', () => {
    const solo = (resets: number, hand: number) => some({ solo: { resets, best: { '15.one.hand': hand }, last: {} } });
    expect(merge(solo(0, 40), solo(0, 90)).solo.best).toEqual({ '15.one.hand': 90 });
    const reset = some({ solo: { resets: 1, best: {}, last: {} } });
    expect(merge(reset, solo(0, 90)).solo.best).toEqual({});
    expect(merge(merge(solo(0, 90), solo(1, 12)), reset).solo.best).toEqual({ '15.one.hand': 12 });
  });

  const at = (at: number, run: Run): OpenRun => ({ at, run });
  it('one run on both: the one that is further, and then the one touched last', () => {
    expect(further(at(9, run('a', 2)), at(1, run('a', 3))).at).toBe(1);
    expect(further(at(9, run('a', 3, false)), at(1, run('a', 3))).at).toBe(1); // a hand that was dealt is not taken back
    expect(further(at(9, run('a', 3)), at(1, run('a', 3))).at).toBe(9);
  });
  it('one hand of open face on both: the one with more turns placed goes on', () => {
    const open = (turn: number) => ({ ...run('a', 3), deal: { ...run('a', 3).deal!, turn } });
    expect(further(at(9, open(1)), at(1, open(2))).at).toBe(1);
    expect(further(at(9, open(4)), at(1, run('a', 4, false))).at).toBe(1);
  });
  it('a run that ended does not open again, however late the other copy was touched', () => {
    const ended = some({ hands: { [endKey('a')]: 0 } }), open = some({ runs: { a: at(99, run('a', 4)) } });
    expect(merge(open, ended).runs).toEqual({});
    expect(merge(merge(ended, some({})), open).runs).toEqual({});
    expect(news(open, ended)).toBeNull();
  });
  it('two runs are both kept', () => {
    expect(Object.keys(merge(some({ runs: { a: at(1, run('a', 1)) } }), some({ runs: { b: at(2, run('b', 1)) } })).runs).sort()).toEqual(['a', 'b']);
  });
  it('cuts a long list of hands into pieces', () => {
    const hands = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`aaaaaaa${i}`, 10]));
    let there = NOTHING, pieces = 0;
    for (let sent = news(some({ hands }), there, 4); sent; sent = news(some({ hands }), there, 4)) { there = merge(there, sent); pieces++; }
    expect([pieces, there.hands]).toEqual([3, hands]);
  });
});

describe('what is let in', () => {
  const good = some({ set: { back: { at: 5, value: 'koi' }, tomorrow: { at: 1, value: true } }, hands: { abcd1234: 24 }, runs: { a: { at: 5, run: run('a', 2) } } });
  it('takes what the game writes, and settings nobody has heard of', () => {
    expect(readSave(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });
  it('knows a run with every card accounted for', () => {
    const r = run('a', 2);
    expect(readRun(r)).toEqual(r);
    expect(readRun({ ...r, extra: 1 })).toEqual(r);
    expect(readRun(run('a', 0, false))).toBeNull();
    expect(readRun(run('a', 10, false))).toBeNull(); // over, so not open
    expect(readRun({ ...r, version: 2 })).toBeNull();
    expect(readRun({ ...r, cards: 13 })).toBeNull();
    expect(readRun({ ...r, deal: { ...r.deal, boards: [emptySpots().with(0, DECK.find((c) => !r.deal!.dealt.includes(c))!)] } })).toBeNull();
    const [first, second] = r.deal!.dealt;
    expect(readRun({ ...r, deal: { ...r.deal, dealt: r.deal!.dealt.with(0, second!) } })).toBeNull();
    expect(readRun({ ...r, deal: { ...r.deal, boards: [emptySpots().with(0, first!).with(1, first!)] } })).toBeNull();
    expect(readRun({ ...r, done: [{ ...r.done[0], points: 900 }] })).toBeNull();
  });
  it.each<[string, unknown]>([
    ['nothing', null], ['a list', []], ['a part missing', { ...good, hands: undefined }],
    ['a list for a table', { ...good, hands: [] }],
    ['a hand worth too much', { ...good, hands: { abcd1234: 1e9 } }], ['less than nothing', { ...good, hands: { abcd1234: -1 } }], ['half', { ...good, hands: { abcd1234: 1.5 } }],
    ['a strange key', { ...good, hands: { '../../aa': 1 } }], ['a prototype', JSON.parse('{"set":{"__proto__":{"at":1,"value":1}},"hands":{},"told":{},"solo":{"resets":0,"best":{},"last":{}},"runs":{}}')],
    ['a long name', { ...good, set: { name: { at: 1, value: 'x'.repeat(41) } } }], ['unseen letters', { ...good, set: { name: { at: 1, value: 'a\u0007b' } } }], ['an object as a value', { ...good, set: { name: { at: 1, value: {} } } }],
    ['a clock far ahead', { ...good, set: { back: { at: 1001, value: 'koi' } } }],
    ['a run under another name', { ...good, runs: { b: good.runs.a } }], ['a broken run', { ...good, runs: { a: { at: 1, run: {} } } }],
  ])('refuses %s', (_, value) => expect(readSave(value, 1000)).toBeNull());
  it('takes the rest when told to skip what it does not know', () => {
    const odd = { ...good, runs: { ...good.runs, b: { at: 1, run: { version: 2, id: 'b' } } }, hands: { ...good.hands, x: 1 } };
    expect(readSave(odd)).toBeNull();
    expect(readSave(odd, Infinity, true)).toEqual(good);
  });
  it('is not confused by names every object has', () => {
    const odd = readSave({ ...good, set: { constructor: { at: 1, value: 'x' } } })!;
    expect(merge(odd, NOTHING).set).toEqual(odd.set);
    expect(news(odd, NOTHING)!.set).toEqual(odd.set);
  });
  it('fits in what the server keeps', () => expect(LIMITS.hands / (10 * 365)).toBeGreaterThan(16));
});

describe('the code', () => {
  it('is read however it is typed', () => {
    const code = newPlayerCode(), shown = showCode(code);
    expect(shown).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    for (const typed of [code, shown, shown.toLowerCase(), ` ${shown.replaceAll('-', ' ')} `, `https://x.example/games-scoop/${playerPath(code)}`]) expect(cleanPlayerCode(typed)).toBe(code);
    expect(isPlayerCode(code.slice(1))).toBe(false);
    expect(isPlayerCode(`O${code.slice(1)}`)).toBe(false);
  });
  it('is read from the address, and only from its own', () => {
    expect(codeFromPath('#/player/K7Q2-M9XD-4HTP')).toBe('K7Q2M9XD4HTP');
    expect(codeFromPath('#/player/K7Q2')).toBe('');
    expect(codeFromPath('#/t/K7Q2')).toBeNull();
  });
});
