import { describe, expect, it } from 'vitest';
import type { TableView } from '@scoop/protocol';
import { DEFAULT_SETTINGS } from '@scoop/rules';
import { seat } from '../src/dev/fakeNet.ts';
import { cardsLine } from '../src/screens/Lobby.tsx';
import { isStopped, othersAfter, screenFor } from '../src/screens/flow.ts';
import { cleanCode, isCode, parseRoute } from '../src/screens/router.ts';

const view = (more: Partial<TableView>): TableView => ({
  code: 'K7Q2', phase: 'waiting', settings: DEFAULT_SETTINGS, round: 1, you: 0, host: 0, deadline: null, hand: null, showdown: null, facts: null,
  seats: [seat(0, 'A', 'you'), seat(1, 'B', 'bia'), seat(3, 'D', 'teo')], ...more,
});
const showdown = {} as TableView['showdown'];

describe('routes', () => {
  it('reads every one', () => {
    expect(parseRoute('')).toEqual({ name: 'home' });
    expect(parseRoute('#/new')).toEqual({ name: 'new' });
    expect(parseRoute('#/t/k7q2')).toEqual({ name: 'table', code: 'K7Q2' });
    expect(parseRoute('#/t/K7Q2?x=1')).toEqual({ name: 'table', code: 'K7Q2' });
    expect(parseRoute('#/alone')).toEqual({ name: 'alone', mode: null, cards: null });
    expect(parseRoute('#/alone/two')).toEqual({ name: 'alone', mode: 'two', cards: null });
    expect(parseRoute('#/alone/open')).toEqual({ name: 'alone', mode: 'open', cards: null });
    expect(parseRoute('#/how/open')).toEqual({ name: 'how', part: 'open' });
    expect(parseRoute('#/alone/two/17')).toEqual({ name: 'alone', mode: 'two', cards: 17 });
    expect(parseRoute('#/alone/one/52')).toEqual({ name: 'alone', mode: 'one', cards: null });
    expect(parseRoute('#/settings')).toEqual({ name: 'settings', page: null });
    expect(parseRoute('#/settings/place')).toEqual({ name: 'settings', page: 'place' });
    expect(parseRoute('#/settings/what')).toEqual({ name: 'settings', page: null });
    expect(parseRoute('#/what')).toEqual({ name: 'home' });
  });
});
describe('table codes', () => {
  it('takes typing, spaces and whole links', () => {
    expect(cleanCode(' k7-q2 9')).toBe('K7Q2');
    expect(cleanCode('https://example.com/games-scoop/#/t/K7Q2')).toBe('K7Q2');
    expect(isCode('K7Q2')).toBe(true);
    expect(isCode('K7Q')).toBe(false);
    expect(isCode('K7O0')).toBe(false);
  });
});
describe('which screen a table shows', () => {
  it('never cuts a showdown short', () => {
    expect(screenFor(view({ phase: 'standings', showdown }), false)).toBe('showdown');
    expect(screenFor(view({ phase: 'finished', showdown }), false)).toBe('showdown');
    expect(screenFor(view({ phase: 'showdown', showdown }), true)).toBe('standings');
    expect(screenFor(view({ phase: 'finished', showdown }), true)).toBe('match-end');
  });
  it('stops when fewer than 2 can play and no clock runs, once the showdown has been watched', () => {
    const table = (deadline: number | null, ...more: Partial<TableView['seats'][number]>[]) => view({ phase: 'standings', deadline, showdown, seats: more.map((m, i) => seat(i, 'A', 'teo', m)) });
    const alone = table(null, {}, { away: true });
    expect(screenFor(alone, false)).toBe('showdown');
    expect(screenFor(alone, true)).toBe('stopped');
    expect(screenFor({ ...alone, showdown: null, round: 0 }, false)).toBe('stopped');
    expect(isStopped(table(5, {}, { away: true }))).toBe(false);
    expect(isStopped(table(null, {}, { away: true, returning: true }))).toBe(false);
    expect(isStopped(table(null, {}, { connected: false }))).toBe(false);
  });
  it('has a place for someone who was not dealt in', () => expect(screenFor(view({ phase: 'arranging' }), false)).toBe('watching'));
  it('lists the others in turn order after you', () => expect(othersAfter(view({ you: 1 })).map((s) => s.name)).toEqual(['D', 'A']));
});

describe('how many cards the waiting room says', () => {
  const says = (cards: 13 | 15 | 17, seats: 2 | 3 | 4, players: number) => cardsLine({ ...DEFAULT_SETTINGS, cards, seats }, players);
  it('never promises more than the deck has', () => {
    expect([1, 2, 3, 4].map((players) => says(15, 4, players))).toEqual([
      '15 cards, 13 with 4 players', '15 cards, 13 with 4 players', '15 cards, 13 with 4 players', '13 cards with 4 players']);
    expect([1, 2, 3].map((players) => says(17, 3, players))).toEqual(Array(3).fill('17 cards each'));
    expect(says(13, 4, 4)).toBe('13 cards each');
  });
});
