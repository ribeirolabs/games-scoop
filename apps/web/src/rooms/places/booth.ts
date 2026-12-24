import { tones } from '../colour.ts';
import { cat, disc, FAINT } from '../pixels.ts';
import type { Plan, Room } from '../types.ts';
import { light } from './light.ts';

/** A film reel, turning: a metal face with round windows, and the film wound dark behind it. */
function reel(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number) {
  const big = r > 9;
  disc(g, x, y, r, '#5f5b6b'); disc(g, x, y, r - 1, '#a5a1b1'); disc(g, x, y, r - 2, '#8d899a');
  for (let i = 0; i < 5; i++) { const a = t * 0.6 + i * 1.2566, q = r * 0.58; disc(g, x + Math.cos(a) * q, y + Math.sin(a) * q, big ? Math.round(r * 0.2) : 1, '#2a1a20'); }
  disc(g, x, y, big ? 2 : 1, '#3a3645'); g.fillStyle = '#d8d3e2'; g.fillRect(x, y, 1, 1);
}
const reels = (m: Plan): [number, number, number][] => (m.kind === 'tall' ? [[m.hx, 10, 8]] : [[m.rx + 1, 120, 16], ...(m.open ? [[m.rx + 4, 8, 13] as [number, number, number]] : [])]);
export const booth: Room = {
  id: 'projection-booth', tone: tones(292, 0.24), wall: '#1d1428', front: '#150e1c', tray: '#20162b', rim: '#a5a1b1', rimLow: '#6d6979',
  scenery: {
    shape: ['round', 5], fuse: [1, 2.6], side: [[3, '#0e0a14'], [2, '#4d4a58']],
    edge: [[1, '#5f5b6b'], [2.6, '#a5a1b1'], [4, '#6d6979'], [5, '#17101f'], [6, '#4a3252']],
    rail: ['#a5a1b1', '#a5a1b1', '#6d6979', '#17101f'], spare: 57,
    surface(p, { w, h, tone, kind }) {
      // light spills from the lens on the right
      light(p, tone, kind, w, h, kind === 'wide' ? (x, y) => { const u = (w - x) / w; return Math.abs(y - h * 0.42) < h * (0.1 + u * 0.4); } : (x, y) => { const u = (w * 1.1 - x) / w; return Math.abs(y - h * 0.34) < h * (0.06 + u * 0.24); });
      p.specks(0, 0, w, h, w * h * 0.003, FAINT, 12, 6);
    },
    trim(p, { w, h, shown }) {
      for (let x = 18; x < w - 14; x += 13) { p.r(x, 2, 1, 1, '#3a3645'); if (shown === h) p.r(x, h - 3, 1, 1, '#3a3645'); }
      for (const [x, y] of [[0, 0], [w - 13, 0], [0, h - 13], [w - 13, h - 13]] as const) if (y < shown) {
        const fx = x ? 1 : 0, fy = y ? 1 : 0;
        for (let j = 0; j < 13; j++) for (let i = 0; i < 13; i++) { const a = fx ? 12 - i : i, b = fy ? 12 - j : j; if (a + b < 15 && a + b > 1) p.r(x + i, y + j, 1, 1, a < 1 || b < 1 ? '#7b7788' : a + b > 13 ? '#5f5b6b' : '#b9b5c5'); }
        p.r(x + (fx ? 8 : 4), y + (fy ? 8 : 4), 1, 1, '#3a3645').r(x + (fx ? 3 : 9), y + (fy ? 10 : 2), 1, 1, '#3a3645').r(x + (fx ? 10 : 2), y + (fy ? 3 : 9), 1, 1, '#3a3645');
      }
    },
    railTrim(p, C) { for (let x = 6; x < C; x += 13) p.r(x, 1, 1, 1, '#3a3645'); },
    wide(p, m) {
      const { C, H, lx, rx } = m;
      p.r(0, 0, C, H, '#2a1d38');
      // padded walls
      for (let y = 2; y < 100; y += 14) for (let x = (((y - 2) / 14) % 2 ? -7 : 0); x < C; x += 14) p.r(x, y, 13, 13, '#312242').r(x, y, 13, 1, '#3d2c50').r(x + 6, y + 6, 1, 1, '#1d1428');
      p.r(0, 100, C, 46, '#21162d').r(0, 100, C, 2, '#4a3560').r(0, 146, C, H, '#170f20');
      // the port into the hall, far left
      p.r(lx - 15, 9, 30, 38, '#0f0a16').r(lx - 13, 11, 26, 34, '#6d7d98').r(lx - 13, 11, 26, 20, '#8fa0b8').r(lx - 11, 13, 22, 12, '#a9b9cc').r(lx - 15, 47, 30, 2, '#4a3560').r(lx - 15, 47, 30, 1, '#6a5080');
      // the projector: lamp house above, the full reel hanging below
      const x = rx;
      p.r(x - 2, 48, 6, 96, '#2b2833').r(x - 2, 48, 2, 96, '#454150').r(x - 15, 141, 32, 4, '#2b2833').r(x - 15, 141, 32, 1, '#5b5768');
      p.r(x - 14, 19, 38, 30, '#566663').r(x - 14, 19, 38, 1, '#8b9c98').r(x - 14, 47, 38, 2, '#2a3433').r(x + 20, 20, 4, 27, '#3f4d4a').r(x - 10, 24, 13, 10, '#33403d').r(x - 9, 25, 11, 1, '#1e2625').r(x - 9, 27, 11, 1, '#1e2625').r(x - 9, 29, 11, 1, '#1e2625').r(x - 9, 31, 11, 1, '#1e2625');
      p.r(x + 7, 25, 9, 8, '#e8b45c').r(x + 8, 26, 7, 6, '#fff2c4').r(x + 11, 25, 1, 8, '#33403d').r(x - 9, 40, 2, 2, '#c42f3a').r(x - 5, 40, 2, 2, '#e4c27a').r(x + 5, 39, 11, 4, '#33403d');
      p.r(x - 21, 21, 7, 11, '#3a3645').r(x - 24, 20, 4, 13, '#7b7788').r(x - 24, 20, 1, 13, '#c9d3e6');
      // cans of film, and the cat on them
      for (const [cx, y, w, c, hi] of [[lx - 1, 138, 34, '#6d6979', '#a5a1b1'], [lx + 2, 131, 32, '#7c4a35', '#a86a4c'], [lx - 2, 124, 34, '#575364', '#8d899a']] as const) p.r(cx - w / 2, y, w, 7, c).r(cx - w / 2, y, w, 1, hi).r(cx - w / 2, y + 6, w, 1, '#0f0a16').r(cx - 6, y + 2, 12, 3, '#c9bfa8').r(cx - 4, y + 3, 7, 1, '#4a4258');
      cat(p, lx - 18, 124);
    },
    tall(p, m) {
      const { C, H } = m;
      p.r(0, 0, C, H, '#241932');
      for (let y = -3; y < H; y += 12) for (let x = ((y + 3) / 12) % 2 ? -6 : 0; x < C; x += 12) p.r(x, y, 11, 11, '#291c38').r(x, y, 11, 1, '#332444');
    },
    above(g, m, t) {
      const tall = m.kind === 'tall';
      // the beam, thin to wide
      const [x0, y0, x1, y1, a, b] = tall ? ([m.C, 40, 0, 26, 3, 11] as const) : ([m.rx - 24, 26, m.lx + 13, 22, 4, 12] as const);
      for (const [k, c] of [[1, 'rgba(190,205,235,.13)'], [0.55, 'rgba(210,222,245,.14)']] as const) {
        g.fillStyle = c;
        for (let x = x1; x < x0; x += 4) { const u = (x0 - x) / (x0 - x1), y = y0 + (y1 - y0) * u, r = Math.round((a + (b - a) * u) * k); g.fillRect(x, Math.round(y - r), Math.min(4, x0 - x), r * 2); }
      }
      g.fillStyle = 'rgba(236,240,255,.55)';
      for (let i = 0; i < (tall ? 8 : 22); i++) { const u = ((i * 0.137 + t * (0.006 + (i % 3) * 0.003)) % 1), x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(i * 5 + t * 0.4) * (a + (b - a) * u) * 0.7; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
      for (const [x, y, r] of reels(m)) reel(g, x, y, r, t);
    },
    thing(p) { // a can of film, seen from above
      p.disc(14, 16, 11, '#120a1a').disc(14, 14, 11, '#575364').disc(14, 14, 10, '#8d899a').disc(14, 14, 8, '#757182').disc(14, 14, 7, '#7e7a8b').r(9, 11, 11, 6, '#cfc5ad').r(9, 11, 11, 1, '#c42f3a').r(11, 13, 7, 1, '#4a4258').r(11, 15, 5, 1, '#4a4258');
    },
  },
};
