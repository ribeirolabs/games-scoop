import { tones } from '../colour.ts';
import { cat, disc, FAINT, oval, SOFT, type Px } from '../pixels.ts';
import type { Plan, Room } from '../types.ts';
import { light } from './light.ts';

const swell = (t: number) => Math.round(Math.sin((t * Math.PI * 2) / 8) * 3);
function porthole(p: Px, x: number, y: number, r: number) {
  p.disc(x, y, r + 4, '#1a1410').disc(x, y, r + 3, '#8a6530').disc(x, y, r + 2, '#b98a45').disc(x, y, r, '#5d4320').holeDisc(x, y, r - 1);
  for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) p.r(x + a * (r + 1.6), y + b * (r + 1.6), 1, 1, '#f0cf8a');
}
const holes = (m: Plan): [number, number, number][] => (m.kind === 'tall' ? [[m.hx, 10, 6], [Math.round(m.C * 0.02), 32, 6], [Math.round(m.C * 0.98), 32, 6]] : [[m.lx, 38, 15], [m.rx, 34, 15], ...(m.open ? ([[m.lx, 90, 15], [m.rx, 90, 15]] as [number, number, number][]) : [])]);
export const cabin: Room = {
  id: 'ships-cabin', tone: tones(214, 0.52), wall: '#26343a', front: '#121a22', tray: '#18222c', rim: '#b06a36', rimLow: '#4a2613',
  scenery: {
    shape: ['cut', 16], fuse: [2, 3.5], side: [[4, '#22120c'], [2, '#4e2a17']],
    edge: [[1, '#5e3319'], [5, '#99582c'], [6, '#4a2613'], [7.4, '#0e1c33'], [8.4, '#35598c']],
    rail: ['#b06a36', '#99582c', '#99582c', '#4a2613', '#0e1c33'], spare: 57,
    surface(p, { w, h, tone, kind }) {
      light(p, tone, kind, w, h, kind === 'wide' ? oval(w / 2, h * 0.5, w * 0.34, h * 0.42) : oval(w / 2, h * 0.4, w * 0.46, h * 0.26));
      p.specks(0, 0, w, h, w * h * 0.012, FAINT, 4).specks(0, 0, w, h, w * h * 0.008, SOFT, 7);
    },
    trim(p, { w, h, shown, depth }) {
      for (let y = 0; y < shown; y++) for (let x = 0; x < w; x++) {
        const d = depth(x, y), a = Math.min(x, w - 1 - x), b = Math.min(y, h - 1 - y);
        if (d > 0 && d < 6 && a + b < 26 && Math.abs(a - b) < 15) p.r(x, y, 1, 1, d < 1 ? '#7d5a28' : d < 5 ? '#c99a4e' : '#5e431d');
      }
      // gaps in the lip, for crumbs
      for (const x of [w * 0.32, w * 0.68]) p.r(x - 5, 1, 10, 4, '#5e3319');
    },
    railTrim(p, C) { for (const x of [0.2, 0.8]) p.r(C * x - 6, 0, 12, 1, '#5e3319').r(C * x - 6, 1, 12, 2, '#6f3f20'); },
    wide(p, m) {
      const { C, H, lx, rx, tr } = m;
      p.r(0, 0, C, H, '#33474d').r(0, 0, C, 5, '#22120c').r(0, 5, C, 1, '#6d4022');
      for (let x = -6; x < C; x += 34) p.r(x, 6, 1, 90, '#26363c').r(x + 1, 6, 1, 90, '#40575d');
      for (let x = -3; x < C; x += 34) for (let y = 10; y < 96; y += 9) p.r(x, y, 1, 1, '#4d676d').r(x, y + 1, 1, 1, '#26363c');
      // a pipe under the ceiling
      p.r(0, 9, C, 3, '#4d5f5e').r(0, 9, C, 1, '#6f8480').r(0, 12, C, 1, '#1e2c31');
      for (let x = 22; x < C; x += 52) p.r(x, 8, 4, 5, '#8a6530').r(x, 8, 4, 1, '#c99a4e');
      for (const [x, y, r] of holes(m)) porthole(p, x, y, r);
      // the bunk on the right, something on the left, teak under everything
      const y = 113;
      p.r(0, y, C, H, '#5a3019').r(0, y, C, 1, '#8a4f2b').r(0, y + 1, C, 1, '#6d3d20');
      for (let x = 6; x < C; x += 17) p.r(x, y + 2, 1, H, '#43220f');
      p.r(0, 143, C, H, '#1c1310').r(0, 143, C, 1, '#2e1f18');
      if (m.alone) { // a sea chest, taken
      const x = lx - 18;
      p.r(x, 124, 36, 19, '#6b4a2c').r(x, 124, 36, 1, '#94683e').r(x, 131, 36, 1, '#3a2616').r(x, 142, 36, 1, '#2e1d10');
      for (const a of [3, 31]) p.r(x + a, 124, 2, 19, '#b98a45');
      p.r(x + 16, 129, 4, 5, '#c99a4e').r(x + 17, 131, 2, 2, '#3a2616');
      return cat(p, x + 2, 124);
    }
    const b = 121, bx = tr - 4, bw = C - tr + 4;
    p.r(bx, b, bw, 6, '#a79c86').r(bx, b, bw, 1, '#c9bfa8').r(bx, b + 5, bw, 9, '#7c2f36').r(bx, b + 5, bw, 1, '#9a4148').r(bx, b + 9, bw, 1, '#d2c6ac').r(bx, b + 14, bw, 3, '#6d3d20').r(bx, b + 14, bw, 1, '#a9653a');
    cat(p, rx - 16, b);
    // a lifebuoy
      for (let j = -13; j <= 13; j++) for (let i = -13; i <= 13; i++) { const q = Math.hypot(i, j); if (q < 13.3 && q > 7) p.r(lx + i, y + 14 + j, 1, 1, Math.abs(Math.abs(i) - Math.abs(j)) < 4 ? (j > 3 ? '#80272d' : '#a8373c') : j > 6 ? '#a89a80' : '#cfc2a6'); }
    },
    tall(p, m) {
      const { C, H } = m;
      p.r(0, 0, C, H, '#26363c').r(0, 0, C, 2, '#22120c').r(0, 2, C, 1, '#5a3019');
      for (let x = 8; x < C; x += 34) { p.r(x, 3, 1, H, '#1e2c31').r(x + 1, 3, 1, H, '#30444a'); for (let y = 6; y < H; y += 9) p.r(x + 3, y, 1, 1, '#3d5359'); }
      for (const [x, y, r] of holes(m)) porthole(p, x, y, r);
      p.r(0, 58, C, H, '#4a2613').r(0, 58, C, 1, '#6d3d20');
    },
    behind(g, m, t) {
      const up = swell(t);
      for (const [x, y, r] of holes(m)) {
        const s = r > 10 ? 1 : 0.5, line = y + 3 + Math.round(up * s);
        g.fillStyle = '#26305a'; g.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1);
        g.fillStyle = '#3a4470'; g.fillRect(x - r, line - 5, r * 2 + 1, 5);
        g.fillStyle = '#6d6a86'; g.fillRect(x - r, line - 2, r * 2 + 1, 2);
        g.fillStyle = '#142840'; g.fillRect(x - r, line, r * 2 + 1, r * 2);
        g.fillStyle = '#26466a';
        const d = Math.floor(t * 1.2);
        for (let i = 0; i < 6; i++) g.fillRect(x - r + ((i * 11 + d + x) % (r * 2)), line + 2 + i * 2, 4 - (i % 2), 1);
      }
    },
    above(g, m, t) { // a lantern on a chain
      if (m.kind === 'tall') return;
      const lean = Math.round(Math.sin((t * Math.PI * 2) / 8 - 0.7) * 2), x = m.tl + 26, box = (a: number, b: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x + a, b, w, h); };
      box(0, 5, 1, 4, '#8a6530'); box(Math.round(lean / 2), 9, 1, 3, '#8a6530');
      for (const [a, b, w, h, c] of [[-3, 12, 7, 1, '#8a6530'], [-4, 13, 9, 2, '#b98a45'], [-3, 15, 7, 7, '#e8a94c'], [-1, 16, 3, 5, '#fff2c4'], [-4, 22, 9, 2, '#8a6530']] as const) box(a + lean, b, w, h, c);
    },
    thing(p) { // a compass
      p.disc(14, 15, 11, '#0c1626').disc(14, 14, 11, '#7d5a28').disc(14, 14, 10, '#c99a4e').disc(14, 14, 8, '#d8ccb0').disc(14, 14, 7, '#c9bc9c');
      for (let i = 0; i < 6; i++) p.r(14 - (i < 3 ? 1 : 0), 8 + i, i < 2 ? 1 : 2, 1, '#a8323a').r(14, 15 + i, i > 3 ? 1 : 2, 1, '#2c3550');
      p.r(14, 14, 1, 1, '#7d5a28').r(6, 14, 1, 1, '#4a4038').r(22, 14, 1, 1, '#4a4038');
    },
  },
};
