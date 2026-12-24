import { tones } from '../colour.ts';
import { dice, FAINT } from '../pixels.ts';
import type { Room } from '../types.ts';
import { light } from './light.ts';

/** The cat, in the dark. */
const DIM = { '#': '#5f3318', a: '#93541f', b: '#b57f45', c: '#1d0e0b', d: '#a8654f' };
/** a body, b stripe, e eye. They look left. */
const FISH = {
  small: ['..aa..a', '.aabaaa', 'aeaabaa', '.aaaa.a'],
  long: ['.....bb......', '..aaaaaaa...a', '.aaaaaaaaa.aa', 'aeaabbbaaaaa.', '.aaaaaaaaa.aa', '...aaaa.....a'],
  flat: ['....a.....', '...aaa....', '..aabaa..a', '.aaabaa.aa', 'aeaabaaaa.', '.aaabaa.aa', '..aabaa..a', '...aaa....', '....a.....'],
};
/** Shape, colours, height on a computer, height on a phone, speed, start. Heights keep them where nothing covers them. */
const SWIM = [
  ['flat', '#d9ae52', '#8a6238', 38, 5, 1.6, 0.06], ['small', '#a5cdd8', '#6897a6', 9, 11, 3.2, 0.32], ['small', '#a5cdd8', '#6897a6', 14, 4, 3.2, 0.29], ['small', '#a5cdd8', '#6897a6', 6, 7, 3.2, 0.26],
  ['long', '#79aec6', '#4d7f9c', 108, 34, 1.1, 0.04], ['flat', '#c9705f', '#8a4a48', 31, 9, -1.3, 0.87], ['long', '#79aec6', '#4d7f9c', 43, 44, -1, 0.93], ['small', '#d9ae52', '#94733f', 105, 50, -2.2, 0.9],
  ['small', '#d9ae52', '#94733f', 111, 28, -2.2, 0.86], ['small', '#a5cdd8', '#6897a6', 30, 40, 2.4, 0.12], ['long', '#79aec6', '#4d7f9c', 8, 13, -0.9, 0.7],
] as const;
export const aquarium: Room = {
  id: 'aquarium', tone: tones(190, 0.55), wall: '#0c2a40', front: '#0a1722', tray: '#10212e', rim: '#6ea3a6', rimLow: '#24474f',
  scenery: {
    shape: ['round', 34], fuse: [1, 2.4], side: [[5, '#04101a'], [3, '#16303a']],
    edge: [[1, '#24474f'], [2.4, '#6ea3a6'], [3.4, '#3a6c72'], [5, '#0b2c35']],
    rail: ['#6ea3a6', '#3a6c72', '#24474f', '#0b2c35'], spare: 84,
    surface(p, { w, h, tone, kind }) {
      // light through water: SOFT-edged and a little uneven
      const c = kind === 'wide' ? ([w / 2, h * 0.36, w * 0.42, h * 0.46] as const) : ([w / 2, h * 0.24, w * 0.62, h * 0.3] as const);
      light(p, tone, kind, w, h, (x, y) => ((x - c[0]) / c[2]) ** 2 + ((y - c[1]) / c[3]) ** 2 < 1 + Math.sin(x * 0.12 + y * 0.05) * 0.1 + Math.sin(y * 0.17) * 0.08);
      const d = dice(21);
      for (let i = 0; i < 5; i++) { let x = d() * w, y = d() * h * 0.2; for (let k = 0; k < 60; k++) { p.r(x, y, 1, 2, FAINT); x += (d() - 0.45) * 3; y += 2; } }
    },
    wide(p, m) { // only the frame, the rocks and the floor; the water is behind
      const { C, H, lx, rx } = m, low = 124;
      p.r(0, 0, C, 4, '#071420').r(0, 4, C, 1, '#1d4157');
      for (const x of [Math.round(C * 0.335), Math.round(C * 0.665)]) p.r(x - 2, 0, 5, low, '#081826').r(x - 2, 0, 1, low, '#1b3d52');
      // rock and weed
      for (const [x, w, h] of [[lx - 26, 30, 14], [lx - 6, 26, 22], [lx + 16, 24, 10], [rx - 30, 26, 12], [rx - 8, 34, 19], [rx + 18, 20, 9]] as const) for (let j = 0; j < h; j++) { const n = Math.round(w * Math.sqrt((j + 1) / h)); p.r(x + (w - n) / 2, low - h + j, n, 1, j < 2 ? '#24566a' : '#123248'); }
      for (const [x, h] of [[lx - 20, 40], [lx - 14, 28], [rx + 20, 46], [rx + 14, 30], [rx - 24, 24]] as const) for (let j = 0; j < h; j++) p.r(x + Math.round(Math.sin(j * 0.32 + x) * 1.6), low - j, 2, 1, j % 5 === 0 ? '#2f7a68' : '#1c5a54');
      p.r(0, low, C, 3, '#1b3d52').r(0, low, C, 1, '#3f7389').r(0, low + 3, C, 6, '#06111c').r(0, low + 9, C, H, '#0d1f2d');
      p.specks(0, low + 10, C, 60, C * 0.4, '#143045', 4, 12);
      // the bench and the cat, who is only looking
      const y = 128;
      p.r(lx - 22, y, 44, 3, '#4c3a34').r(lx - 22, y, 44, 1, '#6d564a').r(lx - 18, y + 3, 3, 12, '#2a201f').r(lx + 15, y + 3, 3, 12, '#2a201f');
      p.r(lx - 15, y, 31, 1, 'rgba(8,4,12,.5)').bitmap('cat', lx - 16, y, DIM);
      // a stand with a sign
      p.r(rx - 1, 122, 2, 20, '#2a3a44').r(rx - 7, 141, 14, 2, '#2a3a44').r(rx - 13, 108, 26, 14, '#8a8672').r(rx - 13, 108, 26, 1, '#b0ab92').r(rx - 10, 111, 20, 1, '#3f3f3a').r(rx - 10, 114, 16, 1, '#5a5a50').r(rx - 10, 117, 18, 1, '#5a5a50');
    },
    tall(p, m) {
      const { C, H } = m;
      p.r(0, 0, C, 2, '#071420').r(0, 2, C, 1, '#1d4157').r(0, 60, C, 2, '#1b3d52').r(0, 62, C, H, '#0a1722');
      for (const [x, h] of [[2, 26], [6, 18], [C - 5, 30], [C - 10, 20], [Math.round(C / 3), 24], [Math.round(C * 0.67), 22]] as const) for (let j = 0; j < h; j++) p.r(x + Math.round(Math.sin(j * 0.32 + x) * 1.4), 59 - j, 2, 1, '#164a4c');
    },
    behind(g, m, t) {
      const tall = m.kind === 'tall', { C } = m, deep = tall ? 62 : 130, colours = tall ? ['#12425a', '#0f3a52', '#0d3249', '#0b2a40'] : ['#1f6480', '#1a5873', '#164c66', '#124059', '#0f364d', '#0c2c42'];
      colours.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, Math.floor((deep * i) / colours.length), C, Math.ceil(deep / colours.length)); });
      // shafts of light
      g.fillStyle = 'rgba(150,220,230,.055)';
      for (const x of [C * 0.06, C * 0.2, C * 0.74, C * 0.9]) for (let y = 0; y < deep * 0.8; y += 4) g.fillRect(Math.round(x - y * 0.18), y, 7 + Math.round(y * 0.07), 4);
      const span = C + 60;
      for (const [kind, a, b, low, high, v, from] of SWIM) {
        const y = tall ? high : low, shape = FISH[kind], x = Math.round((((from * C + 30 + (t - 7) * v) % span) + span) % span) - 30, bob = Math.round(Math.sin(t * 0.7 + from * 90) * 1.2);
        drawFish(g, shape, a, b, x, y + bob, v > 0, tall);
      }
      g.fillStyle = '#7fc0cc';
      for (let i = 0; i < 5; i++) { const y = deep - ((t * 7 + i * 6) % (deep * 2.4)); if (y > 5 && y < deep) g.fillRect(Math.round((tall ? m.hx + 9 : m.rx - 21) + Math.sin(y * 0.2 + i) * 1.5), Math.round(y), i % 2 ? 2 : 1, i % 2 ? 2 : 1); }
    },
    thing(p) { // the guard's torch, off
      p.r(2, 12, 17, 7, '#3f4a50').r(2, 12, 17, 1, '#6b7a82').r(2, 18, 17, 1, '#232b30').r(19, 10, 3, 11, '#56636a').r(22, 9, 4, 13, '#6b7a82').r(22, 9, 4, 1, '#93a4ac').r(26, 10, 1, 11, '#b9c7c4').r(9, 13, 4, 2, '#c42f3a').r(2, 20, 24, 1, '#062028');
      for (const x of [4, 6, 15, 17]) p.r(x, 13, 1, 5, '#2b343a');
    },
  },
};
/** Further away: part water. */
const far = (c: string) => `#${[14, 50, 70].map((water, i) => Math.round(parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) * 0.72 + water * 0.28).toString(16).padStart(2, '0')).join('')}`;
function drawFish(g: CanvasRenderingContext2D, shape: readonly string[], a: string, b: string, x: number, y: number, right: boolean, dim: boolean): void {
  const ink: Record<string, string> = { a: dim ? far(a) : a, b: dim ? far(b) : b, e: '#0a1a26' };
  shape.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const k = row[right ? row.length - 1 - i : i]!; if (k !== '.') { g.fillStyle = ink[k]!; g.fillRect(x + i, y + j, 1, 1); } } });
}
