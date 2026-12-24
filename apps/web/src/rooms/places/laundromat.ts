import { tones } from '../colour.ts';
import { FAINT, SOFT, type Px } from '../pixels.ts';
import type { Plan, Room } from '../types.ts';
import { light } from './light.ts';

/** A round door. The far ones are dimmer. */
function dryer(p: Px, x: number, y: number, r: number, dark = false) {
  const [a, b, c] = dark ? (['#6c8a84', '#48635f', '#2c4240'] as const) : (['#86a69e', '#587670', '#354e4a'] as const);
  p.disc(x, y + 1, r + 2, c).disc(x, y, r + 2, a).disc(x, y, r + 1, b).disc(x, y, r - 1, '#101e22').disc(x, y, r - 2, '#16292e');
  p.r(x + r, y - 2, 3, 4, a).r(x + r, y - 2, 3, 1, '#b4cec6');
}
/** What turns: three rags in a drum. */
function tumble(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number) {
  const turn = (Math.floor(t * 5) / 5) * 1.5;
  ['#c42f3a', '#d8c9a4', '#3f6fa8'].forEach((c, i) => {
    const a = turn + i * 2.1, q = r * 0.42;
    g.fillStyle = c;
    g.fillRect(Math.round(x + Math.cos(a) * q) - 2, Math.round(y + Math.sin(a) * q) - 1, r > 8 ? 5 : 3, r > 8 ? 4 : 2);
  });
  g.fillStyle = '#4f7a80';
  g.fillRect(x - Math.round(r * 0.5), y - Math.round(r * 0.5), 2, 1); g.fillRect(x - Math.round(r * 0.5) - 1, y - Math.round(r * 0.5) + 1, 1, 2);
}
const turning = (m: Plan): [number, number, number] => (m.kind === 'tall' ? [m.hx, 10, 7] : [m.alone ? 18 : m.rx, 118, 12]);
export const laundromat: Room = {
  id: 'laundromat', tone: tones(42, 0.62), wall: '#24403e', front: '#13201f', tray: '#1a2b2a', rim: '#a9b8b4', rimLow: '#6f7c7a',
  scenery: {
    shape: ['round', 22], fuse: [2, 3.4], side: [[4, '#191d1d'], [2, '#56605f']],
    edge: [[1, '#6f7c7a'], [2, '#a9b8b4'], [3.4, '#5f6b69'], [4.4, '#a9b8b4'], [5.4, '#3c3212']],
    rail: ['#a9b8b4', '#6f7c7a', '#a9b8b4', '#4c5655', '#3c3212'], spare: 60,
    surface(p, { w, h, tone, kind }) {
      // a tube light: straight and even, no cone
      const a = kind === 'wide' ? w * 0.12 : w * 0.06;
      light(p, tone, kind, w, h, (x, y) => x > a && x < w - a && y > (kind === 'wide' ? 12 : 10) && y < h * (kind === 'wide' ? 0.88 : 0.62));
      p.specks(0, 0, w, h, w * h * 0.011, FAINT, 2, 2).specks(0, 0, w, h, w * h * 0.008, SOFT, 3, 2);
    },
    wide(p, m) {
      const { C, H, rx } = m, lx = m.alone ? 18 : m.lx;
      p.r(0, 0, C, H, '#35544f');
      for (let y = 6; y < 72; y += 8) p.r(0, y, C, 1, '#2d4945');
      for (let y = 6, k = 0; y < 72; y += 8, k++) for (let x = k % 2 ? 0 : 7; x < C; x += 14) p.r(x, y, 1, 8, '#2d4945');
      // the tube
      p.r(0, 0, C, 5, '#1c312f');
      for (let x = 12; x < C - 40; x += 84) p.r(x, 2, 62, 3, '#8fa8a0').r(x + 2, 3, 58, 2, '#e4f4e4').r(x + 6, 6, 50, 2, '#496b64');
      // dryers above, washers below
      const top = 36, low = 118, step = 36, first = (c: number) => { let x = c; while (x > -20) x -= step; return x; };
      p.r(0, 17, C, 42, '#5b7b75').r(0, 17, C, 1, '#86a69e').r(0, 58, C, 2, '#263e3b');
      for (const c of [lx, rx]) for (let x = first(c); x < C + 20; x += step) if (c === lx ? x < C / 2 - 10 : x > C / 2 + 10) {
        p.r(x + 17, 18, 1, 40, '#3f5a55');
        dryer(p, x, top + 3, 12);
      }
      p.r(0, 72, C, 10, '#2a4441').r(0, 72, C, 1, '#4c6d67').r(0, 82, C, 16, '#6f908a').r(0, 82, C, 1, '#9dbab2').r(0, 97, C, 48, '#5f7f79').r(0, 97, C, 1, '#3f5a55');
      for (const c of [lx, rx]) for (let x = first(c); x < C + 20; x += step) if (c === lx ? x < C / 2 - 10 : x > C / 2 + 10) {
        p.r(x + 17, 83, 1, 62, '#3f5a55').r(x + 18, 83, 1, 62, '#86a69e');
        p.r(x - 12, 87, 9, 4, '#2c4240').r(x + 5, 88, 2, 2, '#c42f3a').r(x + 9, 88, 2, 2, '#e4c27a');
        if (c === rx || x !== lx) dryer(p, x, low, 12);
      }
      dryer(p, lx, low, 12);
      p.r(0, 142, C, 3, '#22312f');
      // chequered floor, dim
      for (let y = 145; y < H; y += 7) for (let x = ((y - 145) / 7) % 2 ? 0 : 12; x < C; x += 24) p.r(x, y, 12, 7, '#2a3a38').r(x + 12, y, 12, 7, '#1b2827').r(x - 12, y, 12, 7, '#1b2827');
      // the cat has found the clean laundry
      const by = 143, bx = m.alone ? 39 : lx - 19;
      p.r(bx + 2, by - 14, 34, 4, '#d8ccb0').r(bx + 4, by - 15, 12, 2, '#b9ab8c');
      p.bitmap('cat', bx + 3, by - 11);
      p.r(bx, by - 11, 38, 11, '#a8743a').r(bx, by - 11, 38, 2, '#cf9850').r(bx + 1, by - 1, 36, 1, '#5c3c1c');
      for (let x = bx + 3; x < bx + 36; x += 4) p.r(x, by - 8, 2, 2, '#6f4a22').r(x, by - 4, 2, 2, '#6f4a22');
    },
    tall(p, m) {
      const { C, H, hx } = m;
      p.r(0, 0, C, H, '#35514d').r(0, 0, C, 2, '#1c312f').r(4, 0, C - 8, 1, '#b4ccc2');
      let x = hx; while (x > -12) x -= 25;
      for (; x < C + 12; x += 25) { dryer(p, x, 10, 7, true); p.r(x + 12, 2, 1, 20, '#25403c'); dryer(p, x, 40, 7, true); p.r(x + 12, 28, 1, 26, '#25403c'); }
      p.r(0, 22, C, 1, '#4d6e68').r(0, 23, C, 5, '#223a37').r(0, 54, C, 2, '#1c312f').r(0, 56, C, H, '#1f302e');
    },
    above(g, m, t) {
      const [x, y, r] = turning(m);
      tumble(g, x, y, r, t);
      if (m.kind === 'wide') { g.fillStyle = '#ffd070'; g.fillRect(x + 9, 88, 2, 2); }
    },
    thing(p) { // coins for the next wash
      for (const [x, y, n] of [[5, 24, 5], [16, 25, 3]] as const) for (let i = 0; i < n; i++) p.r(x, y - i * 3, 10, 3, '#8f9a9c').r(x, y - i * 3, 10, 1, '#c3cccc').r(x, y - i * 3 + 2, 10, 1, '#5b6567');
      p.r(6, 9, 8, 1, '#aab4b5').r(17, 16, 8, 1, '#aab4b5').r(5, 27, 22, 1, '#241c08');
    },
  },
};
