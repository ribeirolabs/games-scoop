import type { Page } from '@playwright/test';

/** One picture. The moments themselves, with their cards, are in apps/web/src/dev/social.demo.tsx. */
export interface Shot {
  /** The file's name. */
  name: string;
  /** Where in the game. */
  at: string;
  /** The device's screen. At 390 or more by 560 the game draws one unit as one pixel, so its pixels stay whole. */
  screen: [width: number, height: number];
  /** What the player chose in Settings. */
  settings?: { room?: string; back?: string };
  /** Plays up to the moment. */
  play(page: Page, wait: (ms: number) => Promise<void>, said: (words: RegExp) => Promise<void>): Promise<void>;
  /** The name in a gold band, like the game's own Scoop! It comes out from behind the screen. */
  band?: boolean;
  /** The background. */
  on: 'night' | 'felt';
  /** Size of the screen in the picture, and where its middle goes. */
  scale: number;
  middle: [x: number, y: number];
  /** Degrees. */
  tilt: [x: number, y: number, z: number];
}

const PHONE: [number, number] = [390, 700], DESK: [number, number] = [900, 560], TABLET: [number, number] = [500, 560];
const phone = { screen: PHONE, scale: 1.12, middle: [858, 400], tilt: [10, -16, 4] } as const satisfies Partial<Shot>;
const desk = { screen: DESK, scale: 0.72, middle: [830, 315], tilt: [10, -14, 3] } as const satisfies Partial<Shot>;
const tablet = { screen: TABLET, scale: 0.98, middle: [850, 315], tilt: [8, -14, 3] } as const satisfies Partial<Shot>;
const dealt = 3000;
const still: Shot['play'] = (_, wait) => wait(dealt);

const middleOf = async (page: Page, card: string): Promise<[number, number]> => {
  const box = (await page.getByRole('button', { name: new RegExp(`^${card}$`, 'i') }).boundingBox())!;
  return [box.x + box.width / 2, box.y + 14];
};

export const SHOTS: Shot[] = [
  { name: 'hand', at: '#/dev/social/hand', ...phone, scale: 1.4, middle: [806, 298], tilt: [8, -14, 4], on: 'night', play: still },
  {
    name: 'five', at: '#/dev/social/five', ...phone, screen: [390, 620], scale: 1.12, middle: [845, 352], on: 'felt',
    async play(page, wait) {
      await wait(dealt);
      for (const card of ['king of hearts', 'jack of hearts', '9 of hearts', '5 of hearts', '2 of hearts']) {
        await page.mouse.move(...(await middleOf(page, card)));
        await page.mouse.down();
        await wait(60);
        await page.mouse.up();
        await wait(250);
      }
      // Picked up and held over the bottom row, which lights up.
      await page.mouse.move(...(await middleOf(page, '9 of hearts')));
      await page.mouse.down();
      const [x, y] = await middleOf(page, 'bottom 4, empty');
      await page.mouse.move(x, y, { steps: 8 });
      await wait(100);
      await page.mouse.move(x, y + 50, { steps: 4 });
      await wait(700);
    },
  },
  { name: 'friends', at: '#/dev/social/friends', ...desk, on: 'night', play: still },
  { name: 'scoop', at: '#/dev/social/scoop', ...phone, on: 'night', play: async (_, wait, said) => { await said(/scoop/i); await wait(3200); } },
  { name: 'foul', at: '#/dev/social/foul', ...tablet, on: 'felt', play: async (_, wait, said) => { await said(/foul/i); await wait(1500); } },
  { name: 'royal', band: true, at: '#/dev/social/royal', ...phone, scale: 1.4, middle: [806, 466], tilt: [8, -14, 4], on: 'night', play: async (_, wait, said) => { await said(/royal/i); await wait(300); } },
  { name: 'two-hands', at: '#/dev/social/two', ...desk, on: 'felt', play: still },
  { name: 'podium', at: '#/dev/social/podium', ...tablet, on: 'night', play: (_, wait) => wait(9500) },
  { name: 'backs', at: '#/settings/cards', ...tablet, screen: [420, 474], scale: 1.14, on: 'felt', play: async (page, wait) => { await wait(300); await page.locator('.backs-all').first().evaluate((el) => el.scrollIntoView()); await wait(200); } },
  { name: 'aquarium', at: '#/dev/social/place', ...desk, on: 'night', settings: { room: 'aquarium' }, play: still },
];
/** The one shown when a link is shared. */
export const THUMBNAIL = 'royal';
