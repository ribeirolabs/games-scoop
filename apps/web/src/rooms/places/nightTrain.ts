import { tones } from '../colour.ts';
import { cat, dice, disc, FAINT, oval, roll, SOFT, strip } from '../pixels.ts';
import type { Room } from '../types.ts';
import { light } from './light.ts';

const trainFar = strip(420, 40, (p, d) => {
  let y = 18;
  for (let x = 0; x < 420; x += 6) { y += Math.round((d() - 0.5) * 5); y = Math.max(8, Math.min(26, y)); if (x > 380) y = Math.round(y + (18 - y) * 0.4); p.r(x, y, 6, 40 - y, '#1f2747'); p.r(x, y, 6, 1, '#2b3560'); }
  for (let i = 0; i < 9; i++) { const x = d() * 410, v = 26 + d() * 6; p.r(x, v, 1, 1, '#e0a24a'); if (d() > 0.5) p.r(x + 3, v + 1, 1, 1, '#a8743a'); }
});
const trainNear = strip(360, 40, (p, d) => {
  p.r(0, 32, 360, 8, '#0f1226');
  for (let x = 0; x < 360; x += 4) { const h = 2 + Math.floor(d() * 5); p.r(x, 32 - h, 5, h + 1, '#0f1226'); }
  for (let i = 0; i < 9; i++) { const x = Math.floor(8 + i * 38 + d() * 12), h = 9 + Math.floor(d() * 9); for (let j = 0; j < h; j++) p.r(x - Math.floor(j / 3), 31 - h + j, 1 + 2 * Math.floor(j / 3), 1, '#0f1226'); }
  for (const x of [60, 240]) { p.r(x, 0, 1, 34, '#0b0d1c'); p.r(x - 3, 4, 7, 1, '#0b0d1c'); p.r(x - 2, 7, 5, 1, '#0b0d1c'); }
});
export const nightTrain: Room = {
  id: 'night-train', tone: tones(18, 0.5), wall: '#2b1620', front: '#1c1018', tray: '#2a1820', rim: '#c08a3a', rimLow: '#7c5422',
  scenery: {
    shape: ['round', 9], fuse: [1, 2.6], side: [[3, '#2c140c'], [2, '#4a2413']],
    edge: [[1, '#6f4a1c'], [2.6, '#c08a3a'], [3.6, '#7c5422'], [5, '#381a10'], [6, '#7a4526']],
    rail: ['#c08a3a', '#c08a3a', '#7c5422', '#381a10'], spare: 84,
    surface(p, { w, h, tone, kind }) {
      light(p, tone, kind, w, h, kind === 'wide' ? oval(w / 2, h * 0.42, w * 0.4, h * 0.44) : oval(w / 2, h * 0.36, w * 0.56, h * 0.3));
      const d = dice(3);
      for (let y = 3; y < h; y += 3) for (let x = -d() * 60; x < w; x += 20 + d() * 70) p.r(x, y + Math.floor(d() * 2), 12 + d() * 50, 1, d() < 0.6 ? FAINT : SOFT);
    },
    wide(p, m) {
      const { C, H, lx, rx } = m, sill = 62;
      // panelling and the window, cut out so that the country shows
      p.r(0, 0, C, H, '#3a1d1a').r(0, 0, C, 3, '#23100f').r(0, 3, C, 1, '#c08a3a').r(0, 4, C, 1, '#6f4a1c');
      for (let x = 8; x < C; x += 5) p.r(x, 5, 1, 2, '#6f4a1c');
      p.r(0, 7, C, 1, '#8c6228').r(0, 8, C, 2, '#23100f');
      p.r(6, 10, C - 12, sill - 10, '#6a3a22').hole(8, 12, C - 16, sill - 14);
      const mid = Math.round(C / 2);
      p.r(mid - 3, 10, 6, sill - 10, '#4a261a');
      // curtains
      for (const [x, f] of [[6, 1], [C - 18, -1]] as const) for (let i = 0; i < 12; i++) p.r(x + i, 10, 1, sill - 10 - (f > 0 ? i : 11 - i), ['#5b2036', '#6d2943', '#4a1a2d'][i % 3]!);
      p.r(0, sill, C, 3, '#8a4c2a').r(0, sill, C, 1, '#a9653a').r(0, sill + 3, C, 2, '#23100f');
      // seats: backs with buttons, then the bench
      p.r(0, sill + 5, C, H, '#4b1f33');
      for (let x = -4; x < C; x += 26) {
        p.r(x, sill + 7, 24, 62, '#5a2840').r(x, sill + 7, 24, 1, '#7a3b57').r(x + 24, sill + 7, 2, 62, '#33131f');
        for (const y of [18, 36, 52]) p.r(x + 7, sill + y, 1, 1, '#33131f').r(x + 16, sill + y, 1, 1, '#33131f');
      }
      const seat = 134;
      p.r(0, seat, C, 4, '#74374f').r(0, seat, C, 1, '#8f4a66').r(0, seat + 4, C, 12, '#4b1f33').r(0, seat + 16, C, H, '#1d0f17');
      // a suitcase on the left, the cat on the right
      const sx = m.alone ? 5 : lx - 15;
      p.r(sx, seat - 20, 30, 20, '#7d5a34').r(sx, seat - 20, 30, 1, '#a47c4a').r(sx, seat - 1, 30, 1, '#4c341c').r(sx + 5, seat - 20, 2, 20, '#543a20').r(sx + 23, seat - 20, 2, 20, '#543a20')
        .r(sx + 11, seat - 23, 8, 1, '#543a20').r(sx + 11, seat - 22, 1, 2, '#543a20').r(sx + 18, seat - 22, 1, 2, '#543a20').r(sx + 14, seat - 12, 2, 2, '#d9b25c').r(sx + 10, seat - 7, 8, 5, '#b9a98a').r(sx + 11, seat - 6, 5, 1, '#6d2943');
      cat(p, m.alone ? 42 : rx - 16, seat);
      // reading lamp on the right
      p.r(rx - 1, 66, 2, 5, '#8c6228').r(rx - 4, 71, 8, 2, '#c08a3a').r(rx - 5, 73, 10, 3, '#e8b45c').r(rx - 4, 76, 8, 1, '#fff2c4');
    },
    tall(p, { C, H }) {
      p.r(0, 0, C, H, '#3a1d1a').r(0, 0, C, 1, '#6f4a1c').r(0, 1, C, 1, '#c08a3a').hole(0, 3, C, 53);
      const mid = Math.round(C / 2);
      p.r(0, 2, C, 1, '#23100f').r(mid - 2, 2, 4, 54, '#4a261a').r(0, 56, C, 2, '#8a4c2a').r(0, 58, C, H, '#4b1f33');
      for (let x = -4; x < C; x += 26) p.r(x + 24, 60, 2, H, '#33131f').r(x, 60, 24, 1, '#7a3b57');
    },
    behind(g, m, t) {
      const { C, kind, hx } = m, tall = kind === 'tall', bottom = tall ? 58 : 62, top = tall ? 0 : 10;
      ['#121630', '#161b39', '#1b2143', '#232a4e'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, top + i * 9, C, 40); });
      g.fillRect(0, bottom - 24, C, 24);
      const moon: readonly [number, number, number] = tall ? ([hx, 6, 5] as const) : ([C - 40, 26, 7] as const);
      disc(g, ...moon, '#cfc39a'); disc(g, moon[0] + 2, moon[1] - 1, moon[2] - 1, '#e8dcb0');
      for (const [x, y] of [[30, 16], [81, 14], [C - 86, 15], [C - 64, 21], [C - 14, 18], [45, 23]] as const) { g.fillStyle = '#7d84a8'; g.fillRect(x, y - (tall ? 8 : 0), 1, 1); }
      // on a phone the hills come up into the strip above the players
      roll(g, trainFar(), t * 3, tall ? -8 : bottom - 38, C);
      if (tall) { g.fillStyle = '#0f1226'; g.fillRect(0, 27, C, 33); }
      roll(g, trainNear(), t * 15, tall ? -11 : bottom - 36, C);
    },
    thing(p) { // tea in a metal holder
      p.r(8, 6, 13, 4, '#b9a48e').r(9, 8, 11, 3, '#8a4a1c').r(8, 11, 13, 12, '#8c7a58').r(8, 11, 13, 1, '#c4b083').r(8, 22, 13, 1, '#5c4d34').r(21, 13, 3, 1, '#8c7a58').r(23, 13, 1, 6, '#8c7a58').r(21, 19, 3, 1, '#8c7a58');
      for (const x of [10, 13, 16, 19]) p.r(x, 13, 1, 8, '#6d5d40');
      p.r(6, 24, 18, 2, '#8c7a58').r(6, 26, 18, 1, '#2c140c').r(18, 2, 1, 6, '#c4b083');
    },
  },
};
