import { RANKS, SUITS, type Card } from 'poker-hands';
import type { Face } from '@scoop/protocol';

const urls = import.meta.glob<string>('../assets/sprites/*.png', { eager: true, query: '?url', import: 'default' });
const images = new Map<string, HTMLCanvasElement>();
let loading: Promise<void> | null = null;

/** Where a sprite's PNG is, for <img>. Give it `image-rendering: pixelated`. */
export const spriteUrl = (name: string): string | undefined => urls[`../assets/sprites/${name}.png`];
export const faceUrl = (face: Face): string => spriteUrl(`player-${face}`)!;

/** Draws every sprite big once, so scaling on the table never blurs. */
export function loadSprites(): Promise<void> {
  return (loading ??= Promise.all(
    Object.entries(urls).map(async ([path, url]) => {
      const name = path.slice(path.lastIndexOf('/') + 1, -4);
      const img = new Image();
      img.src = url;
      await img.decode();
      const by = name.startsWith('cards') ? 5 : 8;
      const c = document.createElement('canvas');
      c.width = img.width * by;
      c.height = img.height * by;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, c.width, c.height);
      images.set(name, c);
    }),
  ).then(() => {}));
}

export function sprite(name: string): HTMLCanvasElement {
  const found = images.get(name);
  if (!found) throw new Error(`No sprite called ${name}. Wait for loadSprites().`);
  return found;
}
/** Falls back to the normal face while a shocked one is not drawn. */
export const faceSprite = (face: Face, shocked = false): HTMLCanvasElement =>
  (shocked && images.get(`player-${face}-shocked`)) || sprite(`player-${face}`);

/** Where a card sits in the `cards` sprite, once made big. */
export const cardCell = (card: Card): [x: number, y: number, w: number, h: number] => [
  RANKS.indexOf(card[0] as (typeof RANKS)[number]) * 210,
  SUITS.indexOf(card[1] as (typeof SUITS)[number]) * 310,
  210,
  310,
];
