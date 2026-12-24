import { tones } from '../colour.ts';
import { cat, dice, FAINT, SOFT, type Px } from '../pixels.ts';
import type { Plan, Room } from '../types.ts';
import { light } from './light.ts';

/** Left edge, width, height, light or dark. */
const ROOFS = [[0, 16, 30, 0], [15, 22, 22, 1], [37, 12, 39, 0], [48, 17, 26, 1], [66, 24, 34, 0], [90, 12, 20, 1], [101, 20, 41, 0], [121, 16, 27, 1], [137, 25, 36, 0], [161, 13, 22, 1], [173, 21, 33, 0], [194, 17, 43, 1], [210, 24, 29, 0], [233, 14, 37, 1], [246, 22, 25, 0], [267, 17, 40, 1], [283, 23, 31, 0], [305, 16, 24, 1], [320, 24, 38, 0], [343, 17, 28, 1], [359, 24, 41, 0], [382, 20, 30, 1], [401, 26, 36, 0], [426, 18, 25, 1]] as const;
function skyline(p: Px, C: number, foot: number, k: number) {
  const d = dice(11);
  for (const [x, w, h] of ROOFS) if (x < C) p.r(x + 5, foot - h * k - 5, w + 2, h * k + 6, '#2a2c48');
  for (const [x, w, h, tone] of ROOFS) {
    if (x >= C) break;
    const y = Math.round(foot - h * k);
    p.r(x, y, w, foot - y, tone ? '#171a2e' : '#1d2037').r(x, y, w, 1, '#30344f');
    for (let j = y + 4; j < foot - 2; j += 4) for (let i = x + 2; i < x + w - 2; i += 3) { const v = d(); if (v < 0.11) p.r(i, j, 1, 2, '#c98f45'); else if (v < 0.16) p.r(i, j, 1, 2, '#7f94a8'); else if (v < 0.5) p.r(i, j, 1, 2, '#262a44'); }
  }
}
const mast = (m: Plan): [number, number] => (m.kind === 'tall' ? [m.hx, 5] : [m.alone ? m.tl + 16 : m.tr - 9, 8]);
export const rooftop: Room = {
  id: 'rooftop', tone: tones(222, 0.16), wall: '#1b1d30', front: '#141521', tray: '#1d1f2f', rim: '#8b93a3', rimLow: '#565d6d',
  scenery: {
    shape: ['round', 2], fuse: [0, 1.6], side: [[3, '#14151d'], [2, '#2a2d3a']],
    edge: [[1.6, '#8b93a3'], [2.6, '#565d6d'], [4, '#2b2f3c'], [5, '#5a6172']],
    rail: ['#8b93a3', '#8b93a3', '#565d6d', '#2b2f3c'], spare: 90,
    surface(p, { w, h, tone, kind }) {
      // light from one side, as from a window across the street
      light(p, tone, kind, w, h, kind === 'wide' ? (x, y) => x + y * 0.8 > w * 0.24 && x + y * 0.8 < w * 0.92 : (x, y) => x + y * 0.5 > w * 0.3 && x + y * 0.5 < w * 1.25);
      // the door's panel, pressed into the metal, clear of the cards
      if (kind === 'wide') p.r(9, 9, w - 18, 1, tone.spot).r(9, 9, 1, h - 18, tone.spot).r(9, h - 9, w - 18, 1, tone.spotEdge).r(w - 9, 9, 1, h - 17, tone.spotEdge);
      p.specks(0, 0, w, h, w * h * 0.004, FAINT, 5, 7).specks(0, 0, w, h, w * h * 0.0015, SOFT, 9, 9);
    },
    trim(p, { w, h, shown }) {
      for (let x = 6; x < w - 4; x += 12) { p.r(x, 2, 1, 1, '#2b2f3c'); if (shown === h) p.r(x, h - 3, 1, 1, '#2b2f3c'); }
      // hinges on the left, the handle on the right
      for (const y of [22, h - 34]) p.r(0, y, 7, 11, '#6f665a').r(0, y, 7, 1, '#9b9080').r(3, y + 2, 1, 1, '#2b2f3c').r(3, y + 8, 1, 1, '#2b2f3c');
      p.r(w - 9, h / 2 - 7, 5, 14, '#8a7a58').r(w - 9, h / 2 - 7, 5, 1, '#c2ad7c').r(w - 7, h / 2 + 2, 1, 3, '#1a1b24');
    },
    railTrim(p, C) { for (let x = 5; x < C; x += 14) p.r(x, 1, 1, 1, '#2b2f3c'); },
    wide(p, m) {
      const { C, H, lx, rx } = m;
      p.bands(0, 0, C, 50, ['#181a30', '#1d1f3a', '#2a2745', '#40304a', '#5c3c48', '#7d4c46']);
      p.r(76, 5, 1, 1, '#8c92b0').r(C - 88, 8, 1, 1, '#8c92b0').r(C - 60, 4, 1, 1, '#8c92b0');
      skyline(p, C, 66, 1);
      // the water tank
      const wx = lx + 6;
      p.r(wx - 11, 46, 2, 20, '#12131f').r(wx + 9, 46, 2, 20, '#12131f').r(wx - 11, 55, 22, 1, '#12131f');
      p.r(wx - 13, 29, 26, 18, '#3d2c30').r(wx - 13, 29, 5, 18, '#523a3a').r(wx + 8, 29, 5, 18, '#2c1f26').r(wx - 13, 34, 26, 1, '#20161c').r(wx - 13, 41, 26, 1, '#20161c');
      for (let i = 0; i < 6; i++) p.r(wx - 14 + i * 2.4, 28 - i, 28 - i * 4.8, 1, i ? '#2c2a3c' : '#454258');
      // the mast
      const [ax, ay] = mast(m);
      p.r(ax, ay, 1, 60, '#11121d').r(ax - 5, ay + 9, 11, 1, '#11121d').r(ax - 3, ay + 14, 7, 1, '#11121d');
      // parapet and roof
      p.r(0, 64, C, 5, '#4a4654').r(0, 64, C, 1, '#6d6876').r(0, 69, C, 16, '#2c2a38').r(0, 85, C, 2, '#17161f').r(0, 87, C, H, '#23222e');
      for (let x = 12; x < C; x += 31) p.r(x, 65, 1, 20, '#201e2a');
      p.specks(0, 90, C, H - 90, C * 0.9, '#2e2d3b', 6, 3).specks(0, 90, C, H - 90, C * 0.5, '#1a1922', 8, 3);
      // a puddle on the right, with the city in it
      const px = rx + 1, py = 131;
      for (let j = -9; j <= 9; j++) { const n = Math.round(24 * Math.sqrt(1 - (j / 9.6) ** 2)) + (j % 3 ? 0 : 2); p.r(px - n, py + j, n * 2, 1, j < -4 ? '#6a4548' : j < 1 ? '#463650' : '#2f2f4d'); }
      for (const [x, y, w, h] of [[-16, -8, 8, 9], [-6, -9, 7, 13], [3, -9, 10, 7], [14, -7, 6, 8]] as const) p.r(px + x, py + y, w, h, '#1f2138');
      for (const [x, y] of [[-14, -5], [-4, -4], [-2, 1], [5, -6], [16, -4]] as const) p.r(px + x, py + y, 1, 2, '#c98f45');
      p.r(px - 20, py + 4, 12, 1, '#454669').r(px + 4, py + 6, 10, 1, '#454669');
      p.r(lx - 22, 141, 44, 2, '#17161f');
      // the cat keeps to a dry crate
      const y = 122;
      p.r(lx - 19, y, 36, 15, '#5a4030').r(lx - 19, y, 36, 1, '#7c5a42').r(lx - 19, y + 4, 36, 1, '#2a1c18').r(lx - 19, y + 9, 36, 1, '#2a1c18').r(lx - 17, y, 2, 15, '#46301f').r(lx + 13, y, 2, 15, '#46301f').r(lx - 19, y + 15, 36, 2, '#15141c');
      cat(p, lx - 17, y);
      // a chimney pipe by the wall
      p.r(rx + 10, 92, 9, 28, '#4b4d5c').r(rx + 10, 92, 2, 28, '#646778').r(rx + 17, 92, 2, 28, '#33343f').r(rx + 7, 88, 15, 4, '#565969').r(rx + 7, 88, 15, 1, '#7a7e90').r(rx + 9, 119, 11, 2, '#15141c');
    },
    tall(p, m) {
      const { C, H } = m;
      p.bands(0, 0, C, 58, ['#15172a', '#181a30', '#1c1e37', '#22233f', '#2c2843', '#3c2e45']);
      skyline(p, C, 62, 1.5);
      const [ax, ay] = mast(m);
      p.r(ax, ay, 1, 58, '#0f101a').r(ax - 5, ay + 6, 11, 1, '#0f101a').r(ax - 3, ay + 10, 7, 1, '#0f101a');
      p.r(0, 62, C, 4, '#4a4654').r(0, 66, C, H, '#23222e').specks(0, 68, C, H - 68, C, '#2e2d3b', 6, 3);
    },
    above(g, m, t) {
      const [x, y] = mast(m), k = Math.max(0, Math.sin((t * Math.PI * 2) / 4.4));
      if (k > 0.35) { g.fillStyle = `rgba(214,60,60,${k > 0.75 ? 0.3 : 0.16})`; g.fillRect(x - 2, y - 2, 5, 5); }
      g.fillStyle = k > 0.75 ? '#ff7a66' : k > 0.35 ? '#c42f3a' : '#5e1d2a';
      g.fillRect(x - 1, y - 1, 3, 3);
      if (Math.floor(t / 7) % 2) { g.fillStyle = '#e0aa58'; g.fillRect(m.kind === 'tall' ? m.C - 9 : m.C - 27, m.kind === 'tall' ? 38 : 47, 3, 3); }
    },
    thing(p) { // a small radio
      p.r(21, 1, 1, 9, '#8b93a3').r(3, 10, 24, 15, '#6b3f36').r(3, 10, 24, 1, '#94604f').r(3, 24, 24, 1, '#3f231f').r(3, 25, 24, 1, '#17181f').disc(10, 17, 5, '#2d2022').disc(10, 17, 3, '#46302f').r(18, 13, 7, 3, '#c9b58a').r(20, 13, 1, 3, '#c42f3a').r(18, 19, 2, 2, '#c9b58a').r(22, 19, 2, 2, '#c9b58a');
    },
  },
};
