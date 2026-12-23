import type { Card } from 'poker-hands';
import { RANKS, SUITS } from 'poker-hands';
import { useEffect, useRef } from 'react';
import bia from '../assets/home/bia.png';
import marina from '../assets/home/marina.png';
import teo from '../assets/home/teo.png';
import { spriteUrl } from '../kit/sprites.ts';
import { systemWantsLessMotion, useSettings } from '../settings.ts';
import { BITMAPS, eachRun, type Bitmap } from './bitmaps.ts';
import { homeSpace, TABLET } from './homeLayout.ts';

/**
 * The back room: friends around the lamp. Fills its parent, which must be positioned.
 * Decorative only, and it never takes a tap. `homeSpace` in homeLayout.ts says where it leaves room for the title and menu.
 *
 * Drawn on a canvas in real screen pixels, so every art pixel is a whole number of them on any screen.
 */
export function HomeScene({ className }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { lessMotion, fourColours, back } = useSettings();
  const still = lessMotion || systemWantsLessMotion;

  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')!;
    let art: Art | null = null, drawn = '', gone = false;
    const show = () => {
      const life = still ? RESTING : lifeAt(performance.now() / 1000);
      const now = JSON.stringify(life);
      if (now === drawn || !c.width || !c.height) return;
      drawn = now;
      paint(g, c.width, c.height, c.width / (c.clientWidth || c.width), art, life);
    };
    const fit = (w: number, h: number) => {
      if (w === c.width && h === c.height) return;
      c.width = w;
      c.height = h;
      drawn = '';
      show();
    };
    const watcher = new ResizeObserver(([entry]) => {
      const exact = entry!.devicePixelContentBoxSize?.[0], css = entry!.contentRect, dpr = devicePixelRatio || 1;
      // The exact size settles rounding. Some browsers get it wrong when zoomed or emulating, so it only gets a say of a pixel.
      const size = (guess: number, told?: number) => (told && Math.abs(told - guess) <= 1.5 ? told : Math.round(guess));
      fit(size(css.width * dpr, exact?.inlineSize), size(css.height * dpr, exact?.blockSize));
    });
    try {
      watcher.observe(c, { box: 'device-pixel-content-box' });
    } catch {
      watcher.observe(c); // Safari
    }
    void loadArt(fourColours ? 'cards' : 'cards-two', `back-${back}`).then((loaded) => {
      if (gone) return;
      art = loaded;
      drawn = '';
      show();
    }, () => { /* the room without its people is still a room */ });
    const timer = still ? 0 : setInterval(() => document.hidden || show(), 100);
    return () => {
      gone = true;
      watcher.disconnect();
      clearInterval(timer);
    };
  }, [still, fourColours, back]);

  return (
    <div className={className} aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', background: 'var(--night)' }}>
      <canvas ref={canvas} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
    </div>
  );
}

// ---------- pictures
interface Art { cards: HTMLImageElement; back: HTMLImageElement; friends: HTMLImageElement[] }
async function loadArt(cards: string, back: string): Promise<Art> {
  const [a, b, ...friends] = await Promise.all([spriteUrl(cards)!, spriteUrl(back)!, marina, teo, bia].map(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  }));
  return { cards: a!, back: b!, friends };
}

// ---------- small life
interface Life {
  /** The cat's back is up. */
  breath: boolean;
  /** How far the steam has climbed, 0 to 7. */
  steam: number;
  /** The lamp's lean, -4 to 4. */
  sway: number;
  /** Which friend has their eyes shut, or -1. */
  blink: number;
}
const RESTING: Life = { breath: false, steam: 0, sway: 0, blink: -1 };
function lifeAt(t: number): Life {
  const wink = t % 5.3;
  return {
    breath: t % 3.6 > 2,
    steam: Math.floor(t / 0.5) % 8,
    sway: Math.round(Math.sin((t * Math.PI * 2) / 9) * 4),
    blink: wink < 0.2 ? [0, 2, 1][Math.floor(t / 5.3) % 3]! : -1,
  };
}
/** Eyes, in portrait pixels: where, the lid's colour, and the lash line under it. */
const EYES = [
  { x: [7, 14], y: 11, h: 3, lid: '#f2c79c', lash: '#1c1226' },
  { x: [8, 13], y: 11, h: 2, lid: '#a5673e', lash: '#1f1416' },
  { x: [8, 13], y: 12, h: 2, lid: '#dda376', lash: '#241629' },
];

// ---------- the room
const C = { night: '#17101f', warm: '#2f2042', felt: '#64203a', lit: '#74294a', wood: '#a35a2a', shade: '#5a2c1c', edge: '#591c35', cream: '#f6ead0', lip: '#c9a97c' };
/** Rows of the cat above this one rise when it breathes in. Its head, on the left, stays down. */
const CAT_BACK = { row: 5, from: 10 };

function paint(g: CanvasRenderingContext2D, W: number, H: number, dpr: number, art: Art | null, life: Life): void {
  const { shape, scale, cx: middle, title, menu } = homeSpace(W / dpr, H / dpr);
  const wide = shape === 'wide', k = scale * dpr, cx = Math.round(middle * dpr);
  /** Design pixels to screen pixels, for places. */
  const at = (v: number) => Math.round(v * k);
  /** The same for the size of one art pixel, which is never less than one. */
  const unit = (v: number) => Math.max(1, Math.round(v * k));
  g.imageSmoothingEnabled = false;

  const box = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const draw = (b: Bitmap, x: number, y: number, u: number) => eachRun(b, (px, py, n, c) => box(x + px * u, y + py * u, n * u, u, c));
  const picture = (img: HTMLImageElement, x: number, y: number, u: number, sx = 0, sy = 0, w = img.width, h = img.height) => g.drawImage(img, sx, sy, w, h, x, y, w * u, h * u);

  // Everything hangs from the back edge of the table.
  const line = wide ? H - at(248) : Math.round((menu.y * dpr)) - at(200);
  const lampU = unit(wide ? 6 : 4), step = unit(wide ? 8 : 4);
  const cordTop = wide ? 0 : Math.round(title.h * dpr);
  // The lamp hangs a bit lower when the room is tall.
  const drop = Math.max(0, Math.round(((line - cordTop) - at(wide ? 552 : 220)) * 0.5));
  const lampY = cordTop + drop, lampH = BITMAPS.lamp.rows.length * lampU, coneTop = lampY + lampH;
  const lean = Math.round(life.sway / 4) * lampU;

  box(0, 0, W, H, C.night);

  // light
  const coneEnd = line + step, [a, b] = wide ? [96, 392] : [40, 184];
  for (let y = coneTop; y < coneEnd; y += step) {
    const t = (y - coneTop) / (coneEnd - coneTop), r = Math.round((at(a!) + (at(b!) - at(a!)) * t) / step) * step;
    const shift = Math.round((life.sway * (0.5 + t)) / 3) * step;
    box(cx - r + Math.round(shift / 2), y, r * 2, Math.min(step, coneEnd - y), C.warm);
  }
  // cord, bending towards the shade
  const cord = lampY + 5 * lampU, bend = Math.round((cordTop + cord) / 2);
  box(cx - lampU, cordTop, lampU * 2, bend - cordTop, C.shade);
  box(cx - lampU + lean, bend, lampU * 2, cord - bend, C.shade);
  draw({ ...BITMAPS.lamp, rows: BITMAPS.lamp.rows.slice(5) }, cx - 16 * lampU + lean, cord, lampU);

  // table
  const front = wide ? H : line + at(176);
  box(0, line, W, front - line, C.felt);
  const oy = line + at(wide ? 112 : 76), rx = at(wide ? 424 : 176), ry = at(wide ? 104 : 56);
  for (let y = oy - ry; y < oy + ry; y += step) {
    const t = 1 - ((y + step / 2 - oy) / ry) ** 2;
    if (t <= 0 || y < line + step || y >= front) continue;
    const r = Math.round((rx * Math.sqrt(t)) / step) * step;
    box(cx - r, y, r * 2, Math.min(step, front - y), C.lit);
  }

  // friends
  const faceU = unit(wide ? 7 : 4), backU = unit(wide ? 3 : 2);
  const seats = wide ? [-244, 4, 252] : [-129, 0, 129];
  const spread = wide ? 1 : Math.min(1.25, W / k / 390);
  const face = (i: number) => cx + at(seats[i]! * spread) - 12 * faceU;
  if (art) art.friends.forEach((img, i) => {
    const x = face(i), y = line + at(wide ? 8 : 4) - 28 * faceU - (i === 1 ? faceU : 0);
    picture(img, x, y, faceU);
    if (life.blink === i) {
      const e = EYES[i]!;
      for (const ex of e.x) {
        box(x + ex * faceU, y + e.y * faceU, 3 * faceU, (e.h - 1) * faceU, e.lid);
        box(x + ex * faceU, y + (e.y + e.h - 1) * faceU, 3 * faceU, faceU, e.lash);
      }
    }
  });
  const rail = at(wide ? 24 : 16), under = at(wide ? 8 : 4);
  box(0, line, W, rail, C.wood);
  box(0, line + rail, W, under, C.shade);
  if (wide) box(0, line + rail + under, W, under, C.edge);
  if (!wide) {
    box(0, front, W, rail, C.wood);
    box(0, front + rail, W, at(8), C.shade);
  }

  // what the friends hold
  if (art) for (let i = 0; i < 3; i++) for (let n = 0; n < 3; n++) {
    const pitch = wide ? 8 : 6, w = 19 * backU, h = 28 * backU;
    const x = face(i) + 12 * faceU - Math.round((w + pitch * 2 * backU) / 2) + n * pitch * backU;
    const y = line + at(wide ? 62 : 42) - (n === 1 ? 30 : 29) * backU;
    box(x - backU, y, w + backU * 2, h, C.cream);
    box(x, y - backU, w, h + backU, C.cream);
    box(x, y + h, w, backU, C.lip);
    picture(art.back, x, y, backU);
  }

  // your cards
  const hand: Card[] = wide ? ['Jd', 'Ks', 'Ac', 'Qh', 'Td'] : ['Jd', 'Ks', 'Qh', 'Ac'];
  const lows = wide ? [20, 8, 0, 8, 20] : [8, 0, 0, 8], half = (hand.length - 1) / 2;
  const room = Math.min(W, at(wide ? 700 : 390)), fits = Math.floor(room / (hand.length * 43 - 1));
  const cardU = Math.max(1, Math.min(unit(wide ? 3 : 2), fits)), cardW = 42 * cardU;
  const pitch = Math.max(at(wide ? 124 : 90), cardW + cardU);
  const handX = cx - Math.round(half * pitch + cardW / 2), handY = line + at(wide ? 84 : 44);
  const cardH = 62 * cardU;
  if (art) hand.forEach((card, i) => {
    const x = handX + i * pitch, y = handY + at(lows[i]!);
    box(x + 2 * cardU, y + 2 * cardU, cardW, cardH - 2 * cardU, 'rgba(28,18,38,.35)');
    picture(art.cards, x, y, cardU, RANKS.indexOf(card[0] as (typeof RANKS)[number]) * 42, SUITS.indexOf(card[1] as (typeof SUITS)[number]) * 62, 42, 62);
  });

  // the cat and the mug, where there is room
  const cat = BITMAPS.cat, mug = BITMAPS.mug, catCols = cat.rows[0]!.length, wanted = unit(wide ? 6 : 3);
  // Beside the cards they shrink to fit, a few pixels clear on both sides.
  const petU = wide ? wanted : Math.min(wanted, Math.floor(handX / (catCols + 4)));
  const catW = catCols * petU, catH = cat.rows.length * petU;
  let catX: number, mugX: number, ground: number;
  if (wide) {
    // A short screen needs this corner for the menu.
    if ((H - at(176)) / dpr < 500) return;
    catX = at(100);
    mugX = at(412);
    ground = line + at(168);
  } else {
    // Phones stay as designed, with the cards alone.
    if (W / dpr < TABLET || petU < wanted * 0.6) return;
    catX = Math.round((handX - catW) / 2);
    mugX = W - Math.round((handX + mug.rows[0]!.length * petU) / 2);
    ground = front - at(20);
  }
  const { row, from } = CAT_BACK, catY = ground - catH;
  eachRun(cat, (x, y, n, c) => box(catX + x * petU, catY + y * petU, n * petU, petU, c));
  if (life.breath) eachRun({ ink: cat.ink, rows: cat.rows.slice(0, row).map((r) => '.'.repeat(from) + r.slice(from)) }, (x, y, n, c) => box(catX + x * petU, catY + (y - 1) * petU, n * petU, petU, c));
  const mugY = ground - mug.rows.length * petU + (wide ? petU : 0);
  draw(mug, mugX, mugY, petU);
  const steamU = unit(wide ? 4 : 2), plume = BITMAPS.steam.rows;
  draw({ ...BITMAPS.steam, rows: plume.map((_, i) => plume[(i + life.steam) % plume.length]!) }, mugX + 2 * petU + steamU, mugY - 11 * steamU, steamU);
}
