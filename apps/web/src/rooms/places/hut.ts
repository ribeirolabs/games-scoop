import { tones } from '../colour.ts';
import { cat, FAINT, oval, SOFT, type Px } from '../pixels.ts';
import type { Plan, Room } from '../types.ts';
import { light } from './light.ts';

type Box = readonly [x: number, y: number, w: number, h: number];
const pane = (m: Plan): Box => (m.kind === 'tall' ? [m.hx - 11, 2, 22, 17] : [m.rx - 19, 14, 38, 36]);
const paneLeft = (m: Plan): Box | null => (m.open ? [m.lx - 14, 16, 28, 30] : null);
const stoveAt = (m: Plan) => (m.alone ? m.lx - 18 : m.lx);
export const hut: Room = {
  id: 'mountain-hut', tone: tones(82, 0.4), wall: '#2a1a14', front: '#1a120e', tray: '#251a14', rim: '#a87440', rimLow: '#5c3a1e',
  scenery: {
    shape: ['round', 4], fuse: [0, 1.6], side: [[4, '#24140b'], [2, '#5c3a1e']],
    edge: [[1.6, '#a87440'], [4, '#87582e'], [5, '#2a1a0e'], [6, '#1f2710']],
    rail: ['#a87440', '#87582e', '#5c3a1e', '#1f2710'], spare: 57,
    surface(p, { w, h, tone, kind }) {
      // the stove is low on the left
      light(p, tone, kind, w, h, kind === 'wide' ? oval(w * 0.3, h * 0.66, w * 0.5, h * 0.62) : oval(w * 0.2, h * 0.52, w * 0.86, h * 0.36));
      // wool: a loose weave, and a stripe at each end where no card goes
      for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 0 : 3; x < w; x += 6) p.r(x, y, 2, 1, FAINT);
      if (kind === 'wide') for (const x of [14, w - 22]) p.r(x, 0, 5, h, 'rgba(230,210,160,.10)').r(x + 7, 0, 1, h, 'rgba(230,210,160,.10)');
    },
    trim(p, { w, h, shown }) {
      // stitches along the hem
      for (let x = 9; x < w - 10; x += 5) { p.r(x, 7, 3, 1, '#a8935a'); if (shown === h) p.r(x, h - 8, 3, 1, '#a8935a'); }
      for (let y = 10; y < shown - 8; y += 5) p.r(7, y, 1, 3, '#a8935a').r(w - 8, y, 1, 3, '#a8935a');
    },
    railTrim(p, C) { for (let x = 1; x < C; x += 5) p.r(x, 5, 3, 1, '#8c7a48'); },
    wide(p, m) {
      const { C, H, rx } = m, lx = stoveAt(m);
      // logs
      const log = 13;
      for (let y = -4; y < 146; y += log) p.r(0, y, C, log, '#4c2f1e').r(0, y, C, 2, '#664330').r(0, y + 2, C, 1, '#58382a').r(0, y + log - 3, C, 2, '#3a2216').r(0, y + log - 1, C, 1, '#1d110b');
      p.specks(0, 0, C, 146, C * 0.7, '#3f2617', 5, 9);
      p.r(0, 146, C, H, '#2b1b12').r(0, 146, C, 1, '#4a3020');
      for (let y = 152; y < H; y += 9) p.r(0, y, C, 1, '#1d120c');
      for (const w of [pane(m), paneLeft(m)]) if (w) frameWindow(p, w);
      // the stove and its pipe
      const sx = lx, sy = 100;
      const from = m.open ? 48 : 0;
      p.r(sx - 4, from, 8, sy - from, '#24222a').r(sx - 4, from, 2, sy - from, '#3c3a46').r(sx - 5, 52, 10, 2, '#3c3a46');
      p.r(sx - 17, sy, 34, 38, '#26242c').r(sx - 19, sy - 2, 38, 3, '#3f3d49').r(sx - 19, sy - 2, 38, 1, '#5d5b69').r(sx - 17, sy + 1, 2, 37, '#35333e').r(sx + 14, sy + 1, 3, 37, '#1a181f');
      p.r(sx - 15, sy + 38, 4, 7, '#1a181f').r(sx + 11, sy + 38, 4, 7, '#1a181f').r(sx - 11, sy + 8, 22, 18, '#121016').r(sx - 11, sy + 30, 22, 2, '#121016').r(sx + 12, sy + 15, 2, 5, '#b98a45');
      p.r(sx - 13, sy - 12, 12, 10, '#7a7f86').r(sx - 13, sy - 12, 12, 1, '#a4a9b0').r(sx - 10, sy - 14, 6, 2, '#565b62').r(sx - 1, sy - 10, 3, 2, '#7a7f86').r(sx + 1, sy - 11, 2, 1, '#7a7f86');
      // firewood on the right, the cat on top
      const fy = 144;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = rx - 20 + i * 8 - (j % 2) * 3, y = fy - 4 - j * 7; p.disc(x, y, 3, '#5e3b22').disc(x, y, 2, '#c09058').r(x, y, 1, 1, '#7d5530'); }
      cat(p, rx - 18, fy - 21);
      if (m.alone) { p.r(m.lx + 2, 143, 38, 3, '#6e2f2b').r(m.lx + 2, 143, 38, 1, '#94463c'); cat(p, m.lx + 5, 143); } // on the rug, by the fire
    },
    tall(p, m) {
      const { C, H } = m, log = 9;
      for (let y = -4; y < H; y += log) p.r(0, y, C, log, '#3d2518').r(0, y, C, 1, '#543526').r(0, y + log - 1, C, 1, '#1d110b');
      p.specks(0, 0, C, H, C, '#331e12', 5, 9);
      frameWindow(p, pane(m));
    },
    behind(g, m, t) {
      for (const w of [pane(m), paneLeft(m)]) if (w) {
        const [x, y, a, b] = w;
        g.fillStyle = '#1b2748'; g.fillRect(x, y, a, b);
        g.fillStyle = '#263560'; g.fillRect(x, y + Math.round(b * 0.45), a, b);
        g.fillStyle = '#3f5080'; for (let i = 0; i < a; i += 2) { const k = Math.abs(((i + 9) % 26) - 13); g.fillRect(x + i, y + Math.round(b * 0.55) + Math.round(k * 0.5), 2, b); }
        g.fillStyle = '#c4cfe4'; g.fillRect(x, y + b - 3, a, 3);
        const n = m.kind === 'tall' ? 9 : 24;
        for (let i = 0; i < n; i++) { const v = 2.4 + (i % 4) * 0.8, sway = Math.round(Math.sin(t * 0.6 + i * 2) * 1.4); g.fillStyle = i % 3 ? '#a9b7d6' : '#e6edf8'; g.fillRect(x + ((i * 17 + sway + a) % a), y + Math.floor((i * 11 + t * v) % b), 1, 1); }
      }
    },
    above(g, m, t) {
      if (m.kind === 'tall') return;
      const x = stoveAt(m), y = 100, k = 0.5 + 0.3 * Math.sin(t * 1.1) + 0.2 * Math.sin(t * 2.3), step = Math.round(k * 3);
      g.fillStyle = '#7c2a14'; g.fillRect(x - 10, y + 9, 20, 16);
      g.fillStyle = '#c4501c'; g.fillRect(x - 9, y + 17 - step, 18, 8 + step);
      g.fillStyle = '#f0a23c'; g.fillRect(x - 7, y + 20 - Math.round(step / 2), 5, 5 + Math.round(step / 2)); g.fillRect(x + 1, y + 19 - step, 5, 6 + step);
      g.fillStyle = '#ffe1a0'; g.fillRect(x - 6, y + 23, 3, 2); g.fillRect(x + 2, y + 22, 3, 3);
      g.fillStyle = '#121016'; for (const i of [-5, 0, 5]) g.fillRect(x + i, y + 8, 1, 18);
      g.fillStyle = `rgba(240,140,60,${(0.08 + k * 0.07).toFixed(3)})`; g.fillRect(x - 24, y + 45, 48, 5); g.fillRect(x - 18, y + 50, 36, 3);
    },
    thing(p) { // an enamel mug
      p.r(6, 8, 15, 17, '#a7b3b8').r(6, 8, 3, 17, '#c9d3d6').r(18, 8, 3, 17, '#7f8b91').r(6, 7, 15, 2, '#2f4a78').r(8, 8, 11, 1, '#3a2014').r(21, 11, 3, 2, '#a7b3b8').r(23, 12, 2, 8, '#a7b3b8').r(21, 19, 3, 2, '#7f8b91').r(6, 25, 15, 1, '#141a08').r(10, 18, 2, 2, '#2f3a48').r(16, 12, 1, 2, '#2f3a48');
    },
  },
};
function frameWindow(p: Px, [x, y, w, h]: Box) {
  p.r(x - 3, y - 3, w + 6, h + 6, '#7a4f30').r(x - 3, y - 3, w + 6, 1, '#a06c44').r(x - 3, y + h + 2, w + 6, 1, '#2a1810').hole(x, y, w, h);
  p.r(x + Math.floor(w / 2) - 1, y, 2, h, '#6a4328').r(x, y + Math.floor(h / 2) - 1, w, 2, '#6a4328');
  if (h > 20) p.r(x - 4, y + h + 3, w + 8, 2, '#8a5a38').r(x - 2, y + h + 1, w + 4, 2, '#dbe4f0');
}
