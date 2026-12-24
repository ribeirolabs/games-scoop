/**
 * The places. Each has the same parts:
 *   tone     the table's colours, all exactly as light as today's
 *   surface  what the cards lie on, and where the light falls
 *   edge     the rim of a free-standing table, by depth; `rail` is the same edge on a phone, from the top down
 *   wide/tall  what is around it, painted once
 *   behind/above  the one or two slow movements, drawn each frame
 *   thing    something small beside the top row
 */
import { discOn, dice, Px, tones } from './paint.js';

const NIGHT = '#17101f';
/** Lit area: `test` says whether a pixel is in the light. Steps of 2 keep the edge chunky. */
function light(p, T, w, h, test) {
  p.r(0, 0, w, h, T.base);
  for (let y = 0; y < h; y += 2) {
    let from = -1;
    for (let x = 0; x <= w; x += 2) {
      const on = x < w && test(x + 1, y + 1);
      if (on && from < 0) from = x;
      if (!on && from >= 0) { p.r(from, y, x - from, 2, T.lit); from = -1; }
    }
  }
}
const faint = 'rgba(0,0,0,.05)', soft = 'rgba(255,255,255,.012)';
const oval = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
const cat = (p, x, bottom) => { p.r(x + 1, bottom, 31, 1, 'rgba(8,4,12,.5)'); p.bitmap('cat', x, bottom); };
/** A dim cat for dark places. */
const DIM = { '#': '#5f3318', a: '#93541f', b: '#b57f45', c: '#1d0e0b', d: '#a8654f' };

// ---------- 1
const backRoom = {
  id: 'back-room', name: 'The back room', mood: 'One lamp, no windows. Where it all started.', now: true,
  where: 'Today\'s look, exactly as the game draws it.', moves: 'Nothing moves.',
  wall: NIGHT, front: NIGHT, tray: '#22182e', tone: tones(338, 0.52),
};

// ---------- 2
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
const nightTrain = {
  id: 'night-train', name: 'Night train', mood: 'Second class, last service north. Nobody asks for tickets.',
  where: 'A fold-down walnut table under the compartment window.', moves: 'The country goes by. A pole now and then.',
  wall: '#2b1620', front: '#1c1018', tray: '#2a1820', tone: tones(18, 0.5),
  shape: ['round', 9], fuse: [1, 2.6], side: [[3, '#2c140c'], [2, '#4a2413']],
  edge: [[1, '#6f4a1c'], [2.6, '#c08a3a'], [3.6, '#7c5422'], [5, '#381a10'], [6, '#7a4526']],
  rail: ['#c08a3a', '#c08a3a', '#7c5422', '#381a10'],
  surface(p, { w, h, T, kind }) {
    light(p, T, w, h, kind === 'wide' ? oval(w / 2, h * 0.42, w * 0.4, h * 0.44) : oval(w / 2, h * 0.36, w * 0.56, h * 0.3));
    const d = dice(3);
    for (let y = 3; y < h; y += 3) for (let x = -d() * 60; x < w; x += 20 + d() * 70) p.r(x, y + Math.floor(d() * 2), 12 + d() * 50, 1, d() < 0.6 ? faint : soft);
  },
  wide(p, m) {
    const { C, H, bar, lx, rx, tl, tr } = m, sill = 62;
    // panelling and the window, cut out so that the country shows
    p.r(0, 0, C, H, '#3a1d1a').r(0, 0, C, 3, '#23100f').r(0, 3, C, 1, '#c08a3a').r(0, 4, C, 1, '#6f4a1c');
    for (let x = 8; x < C; x += 5) p.r(x, 5, 1, 2, '#6f4a1c');
    p.r(0, 7, C, 1, '#8c6228').r(0, 8, C, 2, '#23100f');
    p.r(6, 10, C - 12, sill - 10, '#6a3a22').hole(8, 12, C - 16, sill - 14);
    const mid = Math.round(C / 2);
    p.r(mid - 3, 10, 6, sill - 10, '#4a261a');
    // curtains
    for (const [x, f] of [[6, 1], [C - 18, -1]]) for (let i = 0; i < 12; i++) p.r(x + i, 10, 1, sill - 10 - (f > 0 ? i : 11 - i), ['#5b2036', '#6d2943', '#4a1a2d'][i % 3]);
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
    const sx = lx - 15;
    p.r(sx, seat - 20, 30, 20, '#7d5a34').r(sx, seat - 20, 30, 1, '#a47c4a').r(sx, seat - 1, 30, 1, '#4c341c').r(sx + 5, seat - 20, 2, 20, '#543a20').r(sx + 23, seat - 20, 2, 20, '#543a20')
      .r(sx + 11, seat - 23, 8, 1, '#543a20').r(sx + 11, seat - 22, 1, 2, '#543a20').r(sx + 18, seat - 22, 1, 2, '#543a20').r(sx + 14, seat - 12, 2, 2, '#d9b25c').r(sx + 10, seat - 7, 8, 5, '#b9a98a').r(sx + 11, seat - 6, 5, 1, '#6d2943');
    cat(p, rx - 16, seat);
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
    const moon = tall ? [hx, 6, 5] : [C - 40, 26, 7];
    discOn(g, ...moon, '#cfc39a'); discOn(g, moon[0] + 2, moon[1] - 1, moon[2] - 1, '#e8dcb0');
    for (const [x, y] of [[30, 16], [81, 14], [C - 86, 15], [C - 64, 21], [C - 14, 18], [45, 23]]) { g.fillStyle = '#7d84a8'; g.fillRect(x, y - (tall ? 8 : 0), 1, 1); }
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
};

// ---------- 3
const ROOFS = [[0, 16, 30, 0], [15, 22, 22, 1], [37, 12, 39, 0], [48, 17, 26, 1], [66, 24, 34, 0], [90, 12, 20, 1], [101, 20, 41, 0], [121, 16, 27, 1], [137, 25, 36, 0], [161, 13, 22, 1], [173, 21, 33, 0], [194, 17, 43, 1], [210, 24, 29, 0], [233, 14, 37, 1], [246, 22, 25, 0], [267, 17, 40, 1], [283, 23, 31, 0], [305, 16, 24, 1], [320, 24, 38, 0], [343, 17, 28, 1], [359, 24, 41, 0], [382, 20, 30, 1], [401, 26, 36, 0], [426, 18, 25, 1]];
function skyline(p, C, foot, k) {
  const d = dice(11);
  for (const [x, w, h] of ROOFS) if (x < C) p.r(x + 5, foot - h * k - 5, w + 2, h * k + 6, '#2a2c48');
  for (const [x, w, h, tone] of ROOFS) {
    if (x >= C) break;
    const y = Math.round(foot - h * k);
    p.r(x, y, w, foot - y, tone ? '#171a2e' : '#1d2037').r(x, y, w, 1, '#30344f');
    for (let j = y + 4; j < foot - 2; j += 4) for (let i = x + 2; i < x + w - 2; i += 3) { const v = d(); if (v < 0.11) p.r(i, j, 1, 2, '#c98f45'); else if (v < 0.16) p.r(i, j, 1, 2, '#7f94a8'); else if (v < 0.5) p.r(i, j, 1, 2, '#262a44'); }
  }
}
const mast = (m) => (m.kind === 'tall' ? [m.hx, 5] : [m.tr - 9, 8]);
const rooftop = {
  id: 'rooftop', name: 'Rooftop', mood: 'The rain has stopped. The door only locks from inside.',
  where: 'An old zinc-covered door, laid flat on crates.', moves: 'A red light on a mast, breathing. One window across the street.',
  wall: '#1b1d30', front: '#141521', tray: '#1d1f2f', tone: tones(222, 0.16),
  shape: ['round', 2], fuse: [0, 1.6], side: [[3, '#14151d'], [2, '#2a2d3a']],
  edge: [[1.6, '#8b93a3'], [2.6, '#565d6d'], [4, '#2b2f3c'], [5, '#5a6172']],
  rail: ['#8b93a3', '#8b93a3', '#565d6d', '#2b2f3c'],
  surface(p, { w, h, T, kind }) {
    // light from one side, as from a window across the street
    light(p, T, w, h, kind === 'wide' ? (x, y) => x + y * 0.8 > w * 0.24 && x + y * 0.8 < w * 0.92 : (x, y) => x + y * 0.5 > w * 0.3 && x + y * 0.5 < w * 1.25);
    // the door's two panels, pressed into the metal, clear of the cards
    if (kind === 'wide') for (const [x, y, a, b] of [[9, 9, w - 18, h - 18]]) p.r(x, y, a, 1, T.spot).r(x, y, 1, b, T.spot).r(x, y + b, a, 1, T.spotEdge).r(x + a, y, 1, b + 1, T.spotEdge);
    p.specks(0, 0, w, h, w * h * 0.004, faint, 5, 7).specks(0, 0, w, h, w * h * 0.0015, soft, 9, 9);
  },
  trim(p, { w, h, shown }) {
    for (let x = 6; x < w - 4; x += 12) { p.r(x, 2, 1, 1, '#2b2f3c'); if (shown === h) p.r(x, h - 3, 1, 1, '#2b2f3c'); }
    // hinges on the left, the handle on the right
    for (const y of [22, h - 34]) p.r(0, y, 7, 11, '#6f665a').r(0, y, 7, 1, '#9b9080').r(3, y + 2, 1, 1, '#2b2f3c').r(3, y + 8, 1, 1, '#2b2f3c');
    p.r(w - 9, h / 2 - 7, 5, 14, '#8a7a58').r(w - 9, h / 2 - 7, 5, 1, '#c2ad7c').r(w - 7, h / 2 + 2, 1, 3, '#1a1b24');
  },
  railTrim(p, C) { for (let x = 5; x < C; x += 14) p.r(x, 1, 1, 1, '#2b2f3c'); },
  wide(p, m) {
    const { C, H, lx, rx, tl, tr } = m;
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
    for (const [x, y, w, h] of [[-16, -8, 8, 9], [-6, -9, 7, 13], [3, -9, 10, 7], [14, -7, 6, 8]]) p.r(px + x, py + y, w, h, '#1f2138');
    for (const [x, y] of [[-14, -5], [-4, -4], [-2, 1], [5, -6], [16, -4]]) p.r(px + x, py + y, 1, 2, '#c98f45');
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
};

// ---------- 4
const swell = (t) => Math.round(Math.sin((t * Math.PI * 2) / 8) * 3);
function porthole(p, x, y, r) {
  p.disc(x, y, r + 4, '#1a1410').disc(x, y, r + 3, '#8a6530').disc(x, y, r + 2, '#b98a45').disc(x, y, r, '#5d4320').holeDisc(x, y, r - 1);
  for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) p.r(x + a * (r + 1.6), y + b * (r + 1.6), 1, 1, '#f0cf8a');
}
const holes = (m) => (m.kind === 'tall' ? [[m.hx, 10, 6], [Math.round(m.C * 0.02), 32, 6], [Math.round(m.C * 0.98), 32, 6]] : [[m.lx, 38, 15], [m.rx, 34, 15], [m.lx, 90, 15], [m.rx, 90, 15]].slice(0, m.show ? 4 : 2));
const cabin = {
  id: 'ships-cabin', name: 'Ship\'s cabin', mood: 'Four days to port. The table has a lip for a reason.',
  where: 'Navy baize inside a teak rail, brass on the corners.', moves: 'The sea rises and falls in the portholes. The lantern leans with it.',
  wall: '#26343a', front: '#121a22', tray: '#18222c', tone: tones(214, 0.52),
  shape: ['cut', 16], fuse: [2, 3.5], side: [[4, '#22120c'], [2, '#4e2a17']],
  edge: [[1, '#5e3319'], [5, '#99582c'], [6, '#4a2613'], [7.4, '#0e1c33'], [8.4, '#35598c']],
  rail: ['#b06a36', '#99582c', '#99582c', '#4a2613', '#0e1c33'], railDark: 3,
  surface(p, { w, h, T, kind }) {
    light(p, T, w, h, kind === 'wide' ? oval(w / 2, h * 0.5, w * 0.34, h * 0.42) : oval(w / 2, h * 0.4, w * 0.46, h * 0.26));
    p.specks(0, 0, w, h, w * h * 0.012, faint, 4).specks(0, 0, w, h, w * h * 0.008, soft, 7);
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
    const { C, H, lx, rx, tl, tr } = m;
    p.r(0, 0, C, H, '#33474d').r(0, 0, C, 5, '#22120c').r(0, 5, C, 1, '#6d4022');
    for (let x = -6; x < C; x += 34) p.r(x, 6, 1, 90, '#26363c').r(x + 1, 6, 1, 90, '#40575d');
    for (let x = -3; x < C; x += 34) for (let y = 10; y < 96; y += 9) p.r(x, y, 1, 1, '#4d676d').r(x, y + 1, 1, 1, '#26363c');
    // a pipe under the ceiling
    p.r(0, 9, C, 3, '#4d5f5e').r(0, 9, C, 1, '#6f8480').r(0, 12, C, 1, '#1e2c31');
    for (let x = 22; x < C; x += 52) p.r(x, 8, 4, 5, '#8a6530').r(x, 8, 4, 1, '#c99a4e');
    for (const [x, y, r] of holes(m)) porthole(p, x, y, r);
    // the bunk on the right, a locker on the left, teak under everything
    const y = 113;
    p.r(0, y, C, H, '#5a3019').r(0, y, C, 1, '#8a4f2b').r(0, y + 1, C, 1, '#6d3d20');
    for (let x = 6; x < C; x += 17) p.r(x, y + 2, 1, H, '#43220f');
    p.r(0, 143, C, H, '#1c1310').r(0, 143, C, 1, '#2e1f18');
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
    const lean = Math.round(Math.sin((t * Math.PI * 2) / 8 - 0.7) * 2), x = m.tl + 26, box = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, b, w, h); };
    box(0, 5, 1, 4, '#8a6530'); box(Math.round(lean / 2), 9, 1, 3, '#8a6530');
    for (const [a, b, w, h, c] of [[-3, 12, 7, 1, '#8a6530'], [-4, 13, 9, 2, '#b98a45'], [-3, 15, 7, 7, '#e8a94c'], [-1, 16, 3, 5, '#fff2c4'], [-4, 22, 9, 2, '#8a6530']]) box(a + lean, b, w, h, c);
  },
  thing(p) { // a compass
    p.disc(14, 15, 11, '#0c1626').disc(14, 14, 11, '#7d5a28').disc(14, 14, 10, '#c99a4e').disc(14, 14, 8, '#d8ccb0').disc(14, 14, 7, '#c9bc9c');
    for (let i = 0; i < 6; i++) p.r(14 - (i < 3 ? 1 : 0), 8 + i, i < 2 ? 1 : 2, 1, '#a8323a').r(14, 15 + i, i > 3 ? 1 : 2, 1, '#2c3550');
    p.r(14, 14, 1, 1, '#7d5a28').r(6, 14, 1, 1, '#4a4038').r(22, 14, 1, 1, '#4a4038');
  },
};

// ---------- 5
function dryer(p, x, y, r, dark) {
  const [a, b, c] = dark ? ['#6c8a84', '#48635f', '#2c4240'] : ['#86a69e', '#587670', '#354e4a'];
  p.disc(x, y + 1, r + 2, c).disc(x, y, r + 2, a).disc(x, y, r + 1, b).disc(x, y, r - 1, '#101e22').disc(x, y, r - 2, '#16292e');
  p.r(x + r, y - 2, 3, 4, a).r(x + r, y - 2, 3, 1, '#b4cec6');
}
/** What turns: three rags in a drum. */
function tumble(g, x, y, r, t) {
  const turn = (Math.floor(t * 5) / 5) * 1.5;
  ['#c42f3a', '#d8c9a4', '#3f6fa8'].forEach((c, i) => {
    const a = turn + i * 2.1, q = r * 0.42;
    g.fillStyle = c;
    g.fillRect(Math.round(x + Math.cos(a) * q) - 2, Math.round(y + Math.sin(a) * q) - 1, r > 8 ? 5 : 3, r > 8 ? 4 : 2);
  });
  g.fillStyle = '#4f7a80';
  g.fillRect(x - Math.round(r * 0.5), y - Math.round(r * 0.5), 2, 1); g.fillRect(x - Math.round(r * 0.5) - 1, y - Math.round(r * 0.5) + 1, 1, 2);
}
const turning = (m) => (m.kind === 'tall' ? [m.hx, 10, 7] : [m.rx, 118, 12]);
const laundromat = {
  id: 'laundromat', name: 'Laundromat', mood: 'Three in the morning. One machine still going.',
  where: 'The folding table: brown laminate with a ribbed steel edge.', moves: 'One drum turns. Nothing else is awake.',
  wall: '#24403e', front: '#13201f', tray: '#1a2b2a', tone: tones(42, 0.62),
  shape: ['round', 22], fuse: [2, 3.4], side: [[4, '#191d1d'], [2, '#56605f']],
  edge: [[1, '#6f7c7a'], [2, '#a9b8b4'], [3.4, '#5f6b69'], [4.4, '#a9b8b4'], [5.4, '#3c3212']],
  rail: ['#a9b8b4', '#6f7c7a', '#a9b8b4', '#4c5655', '#3c3212'], railDark: 1,
  surface(p, { w, h, T, kind }) {
    // a tube light: straight and even, no cone
    const a = kind === 'wide' ? w * 0.12 : w * 0.06;
    light(p, T, w, h, (x, y) => x > a && x < w - a && y > (kind === 'wide' ? 12 : 10) && y < h * (kind === 'wide' ? 0.88 : 0.62));
    p.specks(0, 0, w, h, w * h * 0.011, faint, 2, 2).specks(0, 0, w, h, w * h * 0.008, soft, 3, 2);
  },
  wide(p, m) {
    const { C, H, lx, rx } = m;
    p.r(0, 0, C, H, '#35544f');
    for (let y = 6; y < 72; y += 8) p.r(0, y, C, 1, '#2d4945');
    for (let y = 6, k = 0; y < 72; y += 8, k++) for (let x = k % 2 ? 0 : 7; x < C; x += 14) p.r(x, y, 1, 8, '#2d4945');
    // the tube
    p.r(0, 0, C, 5, '#1c312f');
    for (let x = 12; x < C - 40; x += 84) p.r(x, 2, 62, 3, '#8fa8a0').r(x + 2, 3, 58, 2, '#e4f4e4').r(x + 6, 6, 50, 2, '#496b64');
    // dryers above, washers below
    const top = 36, low = 118, step = 36, first = (c) => { let x = c; while (x > -20) x -= step; return x; };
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
    const by = 143, bx = lx - 19;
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
    for (const [x, y, n] of [[5, 24, 5], [16, 25, 3]]) for (let i = 0; i < n; i++) p.r(x, y - i * 3, 10, 3, '#8f9a9c').r(x, y - i * 3, 10, 1, '#c3cccc').r(x, y - i * 3 + 2, 10, 1, '#5b6567');
    p.r(6, 9, 8, 1, '#aab4b5').r(17, 16, 8, 1, '#aab4b5').r(5, 27, 22, 1, '#241c08');
  },
};

// ---------- 6
const pane = (m) => (m.kind === 'tall' ? [m.hx - 11, 2, 22, 17] : [m.rx - 19, 14, 38, 36]);
const paneLeft = (m) => (m.show ? [m.lx - 14, 16, 28, 30] : null);
const hut = {
  id: 'mountain-hut', name: 'Mountain hut', mood: 'The pass is closed until morning. There is firewood.',
  where: 'A pine table with a wool blanket thrown over it.', moves: 'Snow falls outside. The stove glows, slowly.',
  wall: '#2a1a14', front: '#1a120e', tray: '#251a14', tone: tones(82, 0.4),
  shape: ['round', 4], fuse: [0, 1.6], side: [[4, '#24140b'], [2, '#5c3a1e']],
  edge: [[1.6, '#a87440'], [4, '#87582e'], [5, '#2a1a0e'], [6, '#1f2710']],
  rail: ['#a87440', '#87582e', '#5c3a1e', '#1f2710'],
  surface(p, { w, h, T, kind }) {
    // the stove is low on the left
    light(p, T, w, h, kind === 'wide' ? oval(w * 0.3, h * 0.66, w * 0.5, h * 0.62) : oval(w * 0.2, h * 0.52, w * 0.86, h * 0.36));
    // wool: a loose weave, and a stripe at each end where no card goes
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 0 : 3; x < w; x += 6) p.r(x, y, 2, 1, faint);
    if (kind === 'wide') for (const x of [14, w - 22]) p.r(x, 0, 5, h, 'rgba(230,210,160,.10)').r(x + 7, 0, 1, h, 'rgba(230,210,160,.10)');
  },
  trim(p, { w, h, shown }) {
    // stitches along the hem
    for (let x = 9; x < w - 10; x += 5) { p.r(x, 7, 3, 1, '#a8935a'); if (shown === h) p.r(x, h - 8, 3, 1, '#a8935a'); }
    for (let y = 10; y < shown - 8; y += 5) p.r(7, y, 1, 3, '#a8935a').r(w - 8, y, 1, 3, '#a8935a');
  },
  railTrim(p, C) { for (let x = 1; x < C; x += 5) p.r(x, 5, 3, 1, '#8c7a48'); },
  wide(p, m) {
    const { C, H, lx, rx, tl } = m;
    // logs
    const log = 13;
    for (let y = -4; y < 146; y += log) p.r(0, y, C, log, '#4c2f1e').r(0, y, C, 2, '#664330').r(0, y + 2, C, 1, '#58382a').r(0, y + log - 3, C, 2, '#3a2216').r(0, y + log - 1, C, 1, '#1d110b');
    p.specks(0, 0, C, 146, C * 0.7, '#3f2617', 5, 9);
    p.r(0, 146, C, H, '#2b1b12').r(0, 146, C, 1, '#4a3020');
    for (let y = 152; y < H; y += 9) p.r(0, y, C, 1, '#1d120c');
    for (const w of [pane(m), paneLeft(m)]) if (w) frameWindow(p, w);
    // the stove and its pipe
    const sx = lx, sy = 100;
    const from = m.show ? 48 : 0;
    p.r(sx - 4, from, 8, sy - from, '#24222a').r(sx - 4, from, 2, sy - from, '#3c3a46').r(sx - 5, 52, 10, 2, '#3c3a46');
    p.r(sx - 17, sy, 34, 38, '#26242c').r(sx - 19, sy - 2, 38, 3, '#3f3d49').r(sx - 19, sy - 2, 38, 1, '#5d5b69').r(sx - 17, sy + 1, 2, 37, '#35333e').r(sx + 14, sy + 1, 3, 37, '#1a181f');
    p.r(sx - 15, sy + 38, 4, 7, '#1a181f').r(sx + 11, sy + 38, 4, 7, '#1a181f').r(sx - 11, sy + 8, 22, 18, '#121016').r(sx - 11, sy + 30, 22, 2, '#121016').r(sx + 12, sy + 15, 2, 5, '#b98a45');
    p.r(sx - 13, sy - 12, 12, 10, '#7a7f86').r(sx - 13, sy - 12, 12, 1, '#a4a9b0').r(sx - 10, sy - 14, 6, 2, '#565b62').r(sx - 1, sy - 10, 3, 2, '#7a7f86').r(sx + 1, sy - 11, 2, 1, '#7a7f86');
    // firewood on the right, the cat on top
    const fy = 144;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - (j === 2 ? 0 : 0); i++) { const x = rx - 20 + i * 8 - (j % 2) * 3, y = fy - 4 - j * 7; p.disc(x, y, 3, '#5e3b22').disc(x, y, 2, '#c09058').r(x, y, 1, 1, '#7d5530'); }
    cat(p, rx - 18, fy - 21);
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
    const x = m.lx, y = 100, k = 0.5 + 0.3 * Math.sin(t * 1.1) + 0.2 * Math.sin(t * 2.3), step = Math.round(k * 3);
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
};
function frameWindow(p, [x, y, w, h]) {
  p.r(x - 3, y - 3, w + 6, h + 6, '#7a4f30').r(x - 3, y - 3, w + 6, 1, '#a06c44').r(x - 3, y + h + 2, w + 6, 1, '#2a1810').hole(x, y, w, h);
  p.r(x + Math.floor(w / 2) - 1, y, 2, h, '#6a4328').r(x, y + Math.floor(h / 2) - 1, w, 2, '#6a4328');
  if (h > 20) p.r(x - 4, y + h + 3, w + 8, 2, '#8a5a38').r(x - 2, y + h + 1, w + 4, 2, '#dbe4f0');
}

// ---------- 7
/** A film reel, turning: a metal face with round windows, and the film wound dark behind it. */
function reel(g, x, y, r, t) {
  const big = r > 9;
  discOn(g, x, y, r, '#5f5b6b'); discOn(g, x, y, r - 1, '#a5a1b1'); discOn(g, x, y, r - 2, '#8d899a');
  for (let i = 0; i < 5; i++) { const a = t * 0.6 + i * 1.2566, q = r * 0.58; discOn(g, x + Math.cos(a) * q, y + Math.sin(a) * q, big ? Math.round(r * 0.2) : 1, '#2a1a20'); }
  discOn(g, x, y, big ? 2 : 1, '#3a3645'); g.fillStyle = '#d8d3e2'; g.fillRect(x, y, 1, 1);
}
const reels = (m) => (m.kind === 'tall' ? [[m.hx, 10, 8]] : [[m.rx + 1, 120, 16], ...(m.show ? [[m.rx + 4, 8, 13]] : [])]);
const booth = {
  id: 'projection-booth', name: 'Projection booth', mood: 'It is a long film. Nobody checks up here.',
  where: 'A flight case on its side: plum board, aluminium corners.', moves: 'The reels turn. Dust drifts through the beam.',
  wall: '#1d1428', front: '#150e1c', tray: '#20162b', tone: tones(292, 0.24),
  shape: ['round', 5], fuse: [1, 2.6], side: [[3, '#0e0a14'], [2, '#4d4a58']],
  edge: [[1, '#5f5b6b'], [2.6, '#a5a1b1'], [4, '#6d6979'], [5, '#17101f'], [6, '#4a3252']],
  rail: ['#a5a1b1', '#a5a1b1', '#6d6979', '#17101f'],
  surface(p, { w, h, T, kind }) {
    // light spills from the lens on the right
    light(p, T, w, h, kind === 'wide' ? (x, y) => { const u = (w - x) / w; return Math.abs(y - h * 0.42) < h * (0.1 + u * 0.4); } : (x, y) => { const u = (w * 1.1 - x) / w; return Math.abs(y - h * 0.34) < h * (0.06 + u * 0.24); });
    p.specks(0, 0, w, h, w * h * 0.003, faint, 12, 6);
  },
  trim(p, { w, h, shown }) {
    for (let x = 18; x < w - 14; x += 13) { p.r(x, 2, 1, 1, '#3a3645'); if (shown === h) p.r(x, h - 3, 1, 1, '#3a3645'); }
    for (const [x, y] of [[0, 0], [w - 13, 0], [0, h - 13], [w - 13, h - 13]]) if (y < shown) {
      const fx = x ? 1 : 0, fy = y ? 1 : 0;
      for (let j = 0; j < 13; j++) for (let i = 0; i < 13; i++) { const a = fx ? 12 - i : i, b = fy ? 12 - j : j; if (a + b < 15 && a + b > 1) p.r(x + i, y + j, 1, 1, a < 1 || b < 1 ? '#7b7788' : a + b > 13 ? '#5f5b6b' : '#b9b5c5'); }
      p.r(x + (fx ? 8 : 4), y + (fy ? 8 : 4), 1, 1, '#3a3645').r(x + (fx ? 3 : 9), y + (fy ? 10 : 2), 1, 1, '#3a3645').r(x + (fx ? 10 : 2), y + (fy ? 3 : 9), 1, 1, '#3a3645');
    }
  },
  railTrim(p, C) { for (let x = 6; x < C; x += 13) p.r(x, 1, 1, 1, '#3a3645'); },
  wide(p, m) {
    const { C, H, lx, rx, tl, tr } = m;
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
    for (const [cx, y, w, c, hi] of [[lx - 1, 138, 34, '#6d6979', '#a5a1b1'], [lx + 2, 131, 32, '#7c4a35', '#a86a4c'], [lx - 2, 124, 34, '#575364', '#8d899a']]) p.r(cx - w / 2, y, w, 7, c).r(cx - w / 2, y, w, 1, hi).r(cx - w / 2, y + 6, w, 1, '#0f0a16').r(cx - 6, y + 2, 12, 3, '#c9bfa8').r(cx - 4, y + 3, 7, 1, '#4a4258');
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
    const [x0, y0, x1, y1, a, b] = tall ? [m.C, 40, 0, 26, 3, 11] : [m.rx - 24, 26, m.lx + 13, 22, 4, 12];
    for (const [k, c] of [[1, 'rgba(190,205,235,.13)'], [0.55, 'rgba(210,222,245,.14)']]) {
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
};

// ---------- 8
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
];
const aquarium = {
  id: 'aquarium', name: 'Aquarium', mood: 'After closing. The fish keep their opinions to themselves.',
  where: 'A wet slate counter in front of the big tank.', moves: 'Fish drift past. Bubbles, now and then.',
  wall: '#0c2a40', front: '#0a1722', tray: '#10212e', tone: tones(190, 0.55),
  shape: ['round', 34], fuse: [1, 2.4], side: [[5, '#04101a'], [3, '#16303a']],
  edge: [[1, '#24474f'], [2.4, '#6ea3a6'], [3.4, '#3a6c72'], [5, '#0b2c35']],
  rail: ['#6ea3a6', '#3a6c72', '#24474f', '#0b2c35'],
  surface(p, { w, h, T, kind }) {
    // light through water: soft-edged and a little uneven
    const c = kind === 'wide' ? [w / 2, h * 0.36, w * 0.42, h * 0.46] : [w / 2, h * 0.24, w * 0.62, h * 0.3];
    light(p, T, w, h, (x, y) => ((x - c[0]) / c[2]) ** 2 + ((y - c[1]) / c[3]) ** 2 < 1 + Math.sin(x * 0.12 + y * 0.05) * 0.1 + Math.sin(y * 0.17) * 0.08);
    const d = dice(21);
    for (let i = 0; i < 5; i++) { let x = d() * w, y = d() * h * 0.2; for (let k = 0; k < 60; k++) { p.r(x, y, 1, 2, faint); x += (d() - 0.45) * 3; y += 2; } }
  },
  wide(p, m) { // only the frame, the rocks and the floor; the water is behind
    const { C, H, lx, rx } = m, low = 124;
    p.r(0, 0, C, 4, '#071420').r(0, 4, C, 1, '#1d4157');
    for (const x of [Math.round(C * 0.335), Math.round(C * 0.665)]) p.r(x - 2, 0, 5, low, '#081826').r(x - 2, 0, 1, low, '#1b3d52');
    // rock and weed
    for (const [x, w, h] of [[lx - 26, 30, 14], [lx - 6, 26, 22], [lx + 16, 24, 10], [rx - 30, 26, 12], [rx - 8, 34, 19], [rx + 18, 20, 9]]) for (let j = 0; j < h; j++) { const n = Math.round(w * Math.sqrt((j + 1) / h)); p.r(x + (w - n) / 2, low - h + j, n, 1, j < 2 ? '#24566a' : '#123248'); }
    for (const [x, h] of [[lx - 20, 40], [lx - 14, 28], [rx + 20, 46], [rx + 14, 30], [rx - 24, 24]]) for (let j = 0; j < h; j++) p.r(x + Math.round(Math.sin(j * 0.32 + x) * 1.6), low - j, 2, 1, j % 5 === 0 ? '#2f7a68' : '#1c5a54');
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
    for (const [x, h] of [[2, 26], [6, 18], [C - 5, 30], [C - 10, 20], [Math.round(C / 3), 24], [Math.round(C * 0.67), 22]]) for (let j = 0; j < h; j++) p.r(x + Math.round(Math.sin(j * 0.32 + x) * 1.4), 59 - j, 2, 1, '#164a4c');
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
};
const dimmed = new Map();
function dimmer(c) { let v = dimmed.get(c); if (!v) { v = `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.72 + [14, 50, 70][(i - 1) / 2] * 0.28).toString(16).padStart(2, '0')).join('')}`; dimmed.set(c, v); } return v; }
function drawFish(g, shape, a, b, x, y, right, dim) {
  const ink = { a: dim ? dimmer(a) : a, b: dim ? dimmer(b) : b, e: '#0a1a26' };
  shape.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const k = row[right ? row.length - 1 - i : i]; if (k !== '.') { g.fillStyle = ink[k]; g.fillRect(x + i, y + j, 1, 1); } } });
}

// ---------- strips that roll past
function strip(w, h, make) { let c; return () => { if (!c) { const p = new Px(w, h); make(p, dice(w)); c = p.c; } return c; }; }
function roll(g, c, by, y, C) { for (let x = -(Math.floor(by) % c.width); x < C; x += c.width) g.drawImage(c, x, y); }

export const ENVS = [backRoom, nightTrain, rooftop, cabin, laundromat, hut, booth, aquarium];
