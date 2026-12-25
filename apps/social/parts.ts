import type { FilmTable } from '../web/src/dev/filmNet.ts';
import type { Player } from './player.ts';

/** One stretch of the film. Each stands alone, so it can be cut out. */
export interface Part {
  name: string;
  /** For the list of times. */
  says: string;
  at: string;
  /** Kept on the device before it opens. */
  kept?: Record<string, unknown>;
  /** The solo deals: a number for the first one and for what comes after. */
  seed?: number;
  solo?: { mode: 'one' | 'two'; cards: 13 | 15 | 17; done: number[]; bestHand: number; bestRun?: number };
  table?: FilmTable;
  play(p: Player): Promise<void>;
}

const ME = { name: 'You', face: 'you' } as const;
const settings = (seats: 2 | 3 | 4, cards: 13 | 15 | 17 = 15, rounds: 5 | 10 = 10) => ({ rounds, clock: 60, seats, bonuses: true, cards }) as const;
/** Places and backs open with experience, so whoever uses a later one has it. The three first backs are everyone's. */
const look = (room = 'back-room', back = 'lattice') => ({
  'scoop.settings': { room, back, music: false }, // the film has only the sounds, and the promo adds the tune in time with its cuts
  ...(room !== 'back-room' || !['lattice', 'moon', 'palm'].includes(back) ? { 'scoop.xp': { version: 1, hands: { a: 9000, b: 2000 }, told: 17, toldRooms: 17 } } : {}),
});
const dealt = async (p: Player) => { await p.until(() => !!document.querySelector('[data-id="h0"]') && !document.querySelector('.tb-set:disabled[data-dealing]')); await p.wait(400); };
const set = async (p: Player) => { await p.think(500, 900); await p.button('Set hand'); };
const standing = () => !!document.querySelector('.st-go:not(:disabled)');
/** The showdown and the standings, up to being ready for the next one. */
const watch = async (p: Player) => { await p.until(standing); await p.wait(2600); };
const result = () => !!document.querySelector('.solo.done, .solo.result.done');

export const PARTS: Part[] = [
  {
    name: 'friends', says: 'With three friends. The whole table scooped', at: '#/t/K7Q2', kept: look(),
    table: { seed: 151, settings: settings(4), round: 4, totals: [-9, 14, 6, -11], me: ME, friends: [{ name: 'Nina', face: 'nina', pace: 17 }, { name: 'Kenji', face: 'kenji', pace: 11 }, { name: 'Rafa', face: 'rafa', pace: 14 }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'suit', drag: [2] }); await set(p); await watch(p); },
  },
  {
    name: 'solo', says: 'Alone, one hand. A changed mind', at: '#/alone/one/15', kept: look(), seed: 23,
    solo: { mode: 'one', cards: 15, done: [6, 14, 0], bestHand: 24, bestRun: 96 },
    async play(p) { await dealt(p); await p.arrange({ sort: 'rank', doubt: 1 }); await set(p); await p.until(result); await p.wait(3200); },
  },
  {
    name: 'foul', says: 'Two players. A foul', at: '#/t/K7Q2', kept: look('back-room', 'moon'),
    table: { seed: 26, settings: settings(2), round: 3, totals: [8, -8], me: ME, friends: [{ name: 'Rafa', face: 'rafa', pace: 13 }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'suit', order: [1, 2, 0], foul: true, quick: 0.7 }); await set(p); await watch(p); },
  },
  {
    name: 'cabin', says: 'Three players in the ship’s cabin. The round won, the lead lost', at: '#/t/K7Q2', kept: look('ships-cabin', 'deco'),
    table: { seed: 1116, settings: settings(3), round: 6, totals: [9, -13, 4], me: ME, friends: [{ name: 'Nina', face: 'nina', pace: 16 }, { name: 'Dona', face: 'dona', pace: 13 }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'rank', order: [2, 1, 0], slip: 0 }); await set(p); await watch(p); },
  },
  {
    name: 'two-hands', says: 'Alone, two hands at once', at: '#/alone/two/13', kept: look('back-room', 'palm'), seed: 5,
    solo: { mode: 'two', cards: 13, done: [31, 22], bestHand: 44 },
    async play(p) {
      await dealt(p);
      await p.think(900, 1400);
      await p.sort('rank');
      const boards = await p.best(await p.cards(), 2);
      for (const [i, spots] of boards.entries()) {
        if (i) { await p.button('Hand 2'); await p.think(500, 900); }
        for (const [row, from, to] of [[2, 8, 13], [1, 3, 8], [0, 0, 3]] as const) { await p.think(300, 900); await p.place(row, spots.slice(from, to), row === 1 && i ? 'drag' : 'tap'); }
      }
      await p.think(500, 900);
      await p.button('Set both hands');
      await p.until(result);
      await p.wait(3500);
    },
  },
  {
    name: 'royal', says: 'Three players. A royal flush', at: '#/t/K7Q2', kept: look(),
    table: { seed: 1008, settings: settings(3), round: 6, totals: [-14, 23, -9], me: ME, friends: [{ name: 'Dona', face: 'dona', pace: 12 }, { name: 'Kenji', face: 'kenji', pace: 19 }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'suit', order: [2, 0, 1], slip: 1 }); await set(p); await watch(p); },
  },
  {
    name: 'friend-fouls', says: 'Two players at the aquarium. The other one fouls', at: '#/t/K7Q2', kept: look('aquarium', 'pinstripe'),
    table: { seed: 17, settings: settings(2), round: 5, totals: [-7, 7], me: ME, friends: [{ name: 'Kenji', face: 'kenji', pace: 18, foul: true }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'suit', drag: [2], order: [2, 1, 0] }); await set(p); await watch(p); },
  },
  {
    name: 'card-back', says: 'A card back unlocked, and used', at: '#/alone/one/15', seed: 12,
    kept: { ...look(), 'scoop.xp': { version: 1, hands: { before: 2005 }, told: 6, toldRooms: 6 } },
    solo: { mode: 'one', cards: 15, done: [9, 12, 7, 20], bestHand: 28, bestRun: 101 },
    async play(p) {
      await dealt(p); await p.arrange({ order: [2, 0, 1], quick: 0.8 }); await set(p); await p.until(result); await p.wait(2400);
      await p.button('Use it'); await p.wait(1300); await p.button('Next hand'); await dealt(p); await p.wait(1500);
    },
  },
  {
    name: 'place', says: 'A change of place: the rooftop', at: '#/settings', seed: 46,
    kept: { ...look('back-room', 'koi'), 'scoop.xp': { version: 1, hands: { a: 9000, b: 2000 }, told: 17, toldRooms: 17 } },
    solo: { mode: 'one', cards: 15, done: [11, 4], bestHand: 28, bestRun: 101 },
    async play(p) {
      await p.wait(500);
      await p.page.evaluate(() => { const all = document.querySelector<HTMLElement>('.sheet')!, to = document.querySelector('.places')!.getBoundingClientRect().top - 60; let i = 0; const go = () => { i++; all.scrollTop = to * (1 - (1 - i / 70) ** 3); if (i < 70) requestAnimationFrame(go); }; requestAnimationFrame(go); });
      await p.wait(1900);
      await p.button('Aquarium'); await p.think(700, 900); await p.button('Rooftop'); await p.wait(1100);
      await p.page.evaluate(() => { location.hash = '#/alone/one/15'; });
      await dealt(p); await p.arrange({ sort: 'suit', drag: [1] }); await set(p); await p.until(result); await p.wait(2800);
    },
  },
  {
    name: 'fours', says: 'Three players in the projection booth. Four of a kind, twice', at: '#/t/K7Q2', kept: look('projection-booth', 'harlequin'),
    table: { seed: 1154, settings: settings(3), round: 7, totals: [-20, 12, 8], me: ME, friends: [{ name: 'Rafa', face: 'rafa', pace: 15 }, { name: 'Nina', face: 'nina', pace: 20 }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'rank', order: [2, 1, 0], quick: 0.9 }); await set(p); await watch(p); },
  },
  {
    name: 'scooped', says: 'Two players on the night train. Scooped', at: '#/t/K7Q2', kept: look('night-train', 'bricks'),
    table: { seed: 9, settings: settings(2), round: 2, totals: [4, -4], me: ME, friends: [{ name: 'Nina', face: 'nina', pace: 15 }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'rank', doubt: 2 }); await set(p); await watch(p); },
  },
  {
    name: 'four-players', says: 'Four players on the rooftop', at: '#/t/K7Q2', kept: look('rooftop', 'koi'),
    table: { seed: 51, settings: settings(4), round: 8, totals: [5, 18, -12, -11], me: ME, friends: [{ name: 'Dona', face: 'dona', pace: 13 }, { name: 'Rafa', face: 'rafa', pace: 17 }, { name: 'Kenji', face: 'kenji', pace: 11 }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'suit', slip: 2 }); await set(p); await watch(p); },
  },
  {
    name: 'record', says: 'Alone at the aquarium. A new best hand', at: '#/alone/one/15', kept: look('aquarium', 'cat'), seed: 37,
    solo: { mode: 'one', cards: 15, done: [13, 8, 0, 17, 6, 12], bestHand: 26, bestRun: 118 },
    async play(p) { await dealt(p); await p.arrange({ sort: 'rank', order: [2, 1, 0] }); await set(p); await p.until(result); await p.wait(3600); },
  },
  {
    name: 'seventeen', says: 'Three players, 17 cards each, in the laundromat', at: '#/t/K7Q2', kept: look('laundromat', 'bamboo'),
    table: { seed: 12, settings: settings(3, 17), round: 5, totals: [3, -10, 7], me: ME, friends: [{ name: 'Rafa', face: 'rafa', pace: 21 }, { name: 'Dona', face: 'dona', pace: 16 }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'suit', order: [0, 2, 1], drag: [0] }); await set(p); await watch(p); },
  },
  {
    name: 'duel', says: 'Two players in the mountain hut. A good hand lost on points', at: '#/t/K7Q2', kept: look('mountain-hut', 'cat'),
    table: { seed: 77, settings: settings(2), round: 9, totals: [16, -16], me: ME, friends: [{ name: 'Dona', face: 'dona', pace: 16 }] },
    async play(p) { await dealt(p); await p.arrange({ sort: 'rank', drag: [1] }); await set(p); await watch(p); },
  },
  {
    name: 'podium', says: 'The last round, and the podium', at: '#/t/K7Q2', kept: look('mountain-hut', 'thirteen'),
    table: { seed: 60, settings: settings(4), round: 10, totals: [12, 31, -8, -35], me: ME, friends: [{ name: 'Kenji', face: 'kenji', pace: 14 }, { name: 'Nina', face: 'nina', pace: 18 }, { name: 'Dona', face: 'dona', pace: 10 }] },
    async play(p) {
      await dealt(p); await p.arrange({ sort: 'suit', slip: 2, quick: 0.8 }); await set(p); await watch(p);
      await p.page.locator('.st-go').boundingBox().then((b) => p.tap(b!.x + b!.width / 2, b!.y + b!.height / 2));
      await p.until(() => !!document.querySelector('.st-buttons .st-go') && document.body.innerText.includes('Play again')); await p.wait(4500);
    },
  },
];
