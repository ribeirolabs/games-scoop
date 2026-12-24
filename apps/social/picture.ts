import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { BITMAPS, type BitmapName } from '../web/src/art/bitmaps.ts';
import type { Shot } from './shots.ts';

export const WIDTH = 1200, HEIGHT = 630;
const find = createRequire(new URL('../web/', import.meta.url)).resolve;
const font = readFileSync(find('@fontsource/jacquard-24/files/jacquard-24-latin-400-normal.woff2')).toString('base64');
const small = readFileSync(find('@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2')).toString('base64');

/** A drawing from the game, as SVG. */
function drawing(name: BitmapName, pixel: number, colour?: string): string {
  const { rows, ink } = BITMAPS[name], w = rows[0]!.length;
  const dots = rows.flatMap((row, y) => [...row].map((c, x) => (c === '.' ? '' : `<path fill="${colour ?? (ink as Record<string, string>)[c]}" d="M${x} ${y}h1v1h-1z"/>`))).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * pixel}" height="${rows.length * pixel}" viewBox="0 0 ${w} ${rows.length}" shape-rendering="crispEdges">${dots}</svg>`;
}

const LOOKS = { night: { back: '#17101f', suit: '#221830' }, felt: { back: '#64203a', suit: '#6e2843' } };

/** The suits, one every 60 pixels, just lighter than what they are on. */
function pattern(colour: string): string {
  const suits = (['spadeSmall', 'heartSmall', 'clubSmall', 'diamondSmall'] as const).map((s) => drawing(s, 2, colour));
  const cells = Array.from({ length: 4 }, (_, row) => suits.map((_, x) => suits[(x + row * 2) % 4]!.replace('<svg ', `<svg x="${x * 60 + 23}" y="${row * 60 + 23}" `)).join('')).join('');
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240">${cells}</svg>`)}`;
}

/** A corner in steps, like the game's own panels. */
function steps(s: number): string {
  const left = [[0, 2], [1, 2], [1, 1], [2, 1], [2, 0]], at = (n: number, far: boolean) => (far ? `calc(100% - ${n * s}px)` : `${n * s}px`);
  const corner = (points: number[][], right: boolean, low: boolean) => points.map(([x, y]) => `${at(x!, right)} ${at(y!, low)}`);
  return `polygon(${[...corner(left, false, false), ...corner([...left].reverse(), true, false), ...corner(left, true, true), ...corner([...left].reverse(), false, true)].join(',')})`;
}

/** The whole picture as a page: the name on the left, the screen on the right, as in games-pontinhos. */
export function picture({ on, scale, middle, tilt, band, screen: [w, h] }: Shot, screen: Buffer): string {
  const { back, suit } = LOOKS[on], rim = 8 / scale;
  return `<!doctype html><style>
    @font-face { font-family: Jacquard; src: url(data:font/woff2;base64,${font}); }
    * { margin: 0; box-sizing: border-box; }
    body { position: relative; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; background: ${back} url("${pattern(suit)}"); }
    .name { position: absolute; left: 72px; top: 262px; color: #f6ead0; font: 192px/160px Jacquard; }
    .suits { position: absolute; left: 80px; top: 176px; display: flex; gap: 8px; }
    .suits > * { display: grid; place-items: center; width: 44px; height: 60px; background: #f6ead0; box-shadow: 0 4px #cdb591; clip-path: polygon(0 4px, 4px 4px, 4px 0, 40px 0, 40px 4px, 44px 4px, 44px 60px, 40px 60px, 40px 64px, 4px 64px, 4px 60px, 0 60px); }
    .band { position: absolute; left: 0; top: 136px; width: 100%; height: 340px; background: #f2b63c; box-shadow: inset 0 12px #ffe1a0, inset 0 -12px #ffe1a0, 0 12px #a8661f, 0 -4px #a8661f; }
    .band ~ .name { color: #1c1226; text-shadow: 0 6px #c98a1e; }
    .far { position: absolute; left: ${middle[0]}px; top: ${middle[1]}px; perspective: 1700px; filter: drop-shadow(0 26px 22px #0009); }
    .screen { position: absolute; width: ${w + rim * 2}px; height: ${h + rim * 2}px; left: ${-w / 2 - rim}px; top: ${-h / 2 - rim}px; padding: ${rim}px; background: #f6ead0; clip-path: ${steps(rim * 0.75)};
      transform: rotateX(${tilt[0]}deg) rotateY(${tilt[1]}deg) rotateZ(${tilt[2]}deg) scale(${scale}); }
    img { display: block; width: ${w}px; height: ${h}px; clip-path: ${steps(rim * 0.5)}; }
  </style>
  ${band ? '<div class="band"></div>' : ''}<div class="suits">${(['spadeSmall', 'heartSmall', 'clubSmall', 'diamondSmall'] as const).map((s) => `<div>${drawing(s, 4)}</div>`).join('')}</div>
  <div class="name">Scoop</div>
  <div class="far"><div class="screen"><img src="data:image/png;base64,${screen.toString('base64')}"></div></div>`;
}

/** Where the game is in the film, and how many film pixels one of its own takes. Clear of the strips that apps cover. */
export const GAME = { w: 392, h: 620, scale: 2.25, x: 99, y: 200 };

/** What is around the game in the film, 1080 by 1920. The game itself goes on top. */
export function filmFrame(): string {
  const { back, suit } = LOOKS.night, rim = 10, w = GAME.w * GAME.scale, h = GAME.h * GAME.scale;
  return `<!doctype html><style>
    @font-face { font-family: Jacquard; src: url(data:font/woff2;base64,${font}); }
    * { margin: 0; box-sizing: border-box; }
    body { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: ${back} url("${pattern(suit)}"); }
    .name { position: absolute; left: 99px; top: 72px; color: #f6ead0; font: 96px/96px Jacquard; }
    .screen { position: absolute; left: ${GAME.x - rim}px; top: ${GAME.y - rim}px; width: ${w + rim * 2}px; height: ${h + rim * 2}px; background: #f6ead0; clip-path: ${steps(5)}; }
  </style><div class="name">Scoop</div><div class="screen"></div>`;
}

/** The opening and closing card of the film. */
export function filmCard(address = '', note = ''): string {
  const { back, suit } = LOOKS.night;
  return `<!doctype html><style>
    @font-face { font-family: Jacquard; src: url(data:font/woff2;base64,${font}); }
    @font-face { font-family: Jersey; src: url(data:font/woff2;base64,${small}); }
    * { margin: 0; box-sizing: border-box; }
    body { width: 1080px; height: 1920px; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; background: ${back} url("${pattern(suit)}"); color: #f6ead0; }
    .suits { display: flex; gap: 16px; }
    .suits > * { display: grid; place-items: center; width: 88px; height: 120px; background: #f6ead0; clip-path: ${steps(4)}; }
    .name { margin-top: 56px; font: 336px/300px Jacquard; }
    .address { margin-top: 72px; font: 96px/88px Jersey; color: #ffd070; }
    .note { margin-top: 28px; font: 64px/64px Jersey; color: #cdb9d8; }
  </style><div class="suits">${(['spadeSmall', 'heartSmall', 'clubSmall', 'diamondSmall'] as const).map((s) => `<div>${drawing(s, 8)}</div>`).join('')}</div>
  <div class="name">Scoop</div>${address && `<div class="address">${address}</div>`}${note && `<div class="note">${note}</div>`}`;
}

/** Where the game is in the promo. The words go above it, below what the apps cover. */
export const WINDOW = { w: 1080, h: 1480, y: 440 };

/** What is behind the promo, and the edge of the game's window. */
export function promoBack(): string {
  const { back, suit } = LOOKS.night;
  return `<!doctype html><style>* { margin: 0; } body { position: relative; width: 1080px; height: 1920px; background: ${back} url("${pattern(suit)}"); } i { position: absolute; left: 0; top: ${WINDOW.y - 16}px; width: 1080px; height: 8px; background: #f2b63c; box-shadow: 0 8px #a8661f; }</style><i></i>`;
}

/** One line or two of words, on nothing. */
export function promoWords(words: string): string {
  return `<!doctype html><style>
    @font-face { font-family: Jersey; src: url(data:font/woff2;base64,${small}); }
    * { margin: 0; } body { width: 1080px; height: ${WINDOW.y - 16}px; display: flex; align-items: flex-end; justify-content: center; }
    p { padding-bottom: 34px; font: 120px/100px Jersey; text-align: center; white-space: pre-line; color: #f6ead0; }
  </style><p>${words}</p>`;
}
