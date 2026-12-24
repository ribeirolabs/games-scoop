/** Turns an environment into layers and draws them under the game's own scenes. */
import { ART, Px } from './paint.js';
import { settings, systemWantsLessMotion } from '../../../apps/web/src/settings.ts';
import { COL } from '../../../apps/web/src/kit/feel.ts';

export const now = { env: null };
/** Time spent drawing, for the notes: only ours, not the game's. */
export const cost = { ms: 0, n: 0, whole: 0, frames: 0 };
export const calm = () => settings().lessMotion || systemWantsLessMotion;

/** Size of an art pixel in stage units, so that it is a whole number of screen pixels. */
export const pixelOf = (stage) => { const k = stage.scale; return Math.max(1, Math.round(ART * k)) / k; };

const shelf = new Map();
function kept(key, make) {
  let v = shelf.get(key);
  if (v) { shelf.delete(key); shelf.set(key, v); return v; }
  v = make();
  shelf.set(key, v);
  if (shelf.size > 24) shelf.delete(shelf.keys().next().value);
  return v;
}
function put(stage, canvas, x, y, P) {
  const g = stage.g;
  g.imageSmoothingEnabled = false;
  g.drawImage(canvas, x, y, canvas.width * P, canvas.height * P);
  g.imageSmoothingEnabled = true;
}
/** Runs `fn` with the pen in art pixels. */
function inPixels(stage, P, fn) {
  const g = stage.g;
  g.save();
  g.imageSmoothingEnabled = false;
  g.scale(P, P);
  fn(g);
  g.restore();
}

/** `m` tells a painter what is where, in art pixels. */
export function drawRoom(stage, m0, until = stage.H) {
  const env = now.env, P = pixelOf(stage), q = (v) => Math.round(v / P);
  const m = { ...m0, C: Math.ceil(stage.W / P), H: Math.ceil(stage.H / P) };
  for (const k of ['tl', 'tr', 'tt', 'tb', 'bar', 'hx']) if (m[k] !== undefined) m[k] = q(m[k]);
  if (m.kind === 'wide') { m.lx = Math.round(m.tl / 2); m.rx = Math.round((m.tr + m.C) / 2); }
  const t = calm() ? null : stage.T;
  // A low screen has less room above the buttons. Rows behind the side panels go, so that what stands on the floor still shows.
  const lift = m.kind === 'wide' && !m.show ? Math.max(0, 144 - m.bar) : 0, cut = 84;
  const static_ = kept(`${env.id} room ${JSON.stringify(m)}`, () => {
    const p = new Px(m.C, m.H + lift);
    env[m.kind](p, m);
    if (!lift) return p.c;
    const q = new Px(m.C, m.H);
    q.g.drawImage(p.c, 0, 0, m.C, cut, 0, 0, m.C, cut);
    q.g.drawImage(p.c, 0, cut + lift, m.C, m.H - cut, 0, cut, m.C, m.H - cut);
    return q.c;
  });
  const moving = (fn) => inPixels(stage, P, (g) => {
    if (!lift) return fn(g, m, t ?? 7);
    for (const [y, h, up] of [[0, cut, 0], [cut, m.H, lift]]) { g.save(); g.beginPath(); g.rect(0, y, m.C, h); g.clip(); g.translate(0, -up); fn(g, m, t ?? 7); g.restore(); }
  });
  stage.cover(env.wall);
  if (env.behind) moving(env.behind);
  // Nothing is drawn where the table will cover it anyway.
  const g = stage.g, rows = Math.min(m.H, Math.ceil(until / P) + 1);
  g.imageSmoothingEnabled = false;
  g.drawImage(static_, 0, 0, m.C, rows, 0, 0, m.C * P, rows * P);
  g.imageSmoothingEnabled = true;
  if (env.above) moving(env.above);
}

/** How far inside the edge a pixel is. Zero and below is outside. */
function depthOf({ shape, w, h }) {
  const [kind, n] = shape, cx = w / 2, cy = h / 2;
  return (x, y) => {
    const dx = Math.abs(x + 0.5 - cx), dy = Math.abs(y + 0.5 - cy);
    if (kind === 'cut') return Math.min(cx - dx, cy - dy, (cx + cy - n - dx - dy) / 1.414);
    const qx = dx - (cx - n), qy = dy - (cy - n);
    return n - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
  };
}
/** A table that stands free in the room, painted once. */
function makeTable(env, w, h, open) {
  const { edge, side = [], fuse, shape } = env, high = open ? h + 40 : h, depth = depthOf({ shape, w, h: high }), p = new Px(w, h + 6);
  const top = new Px(w, h);
  env.surface(top, { kind: 'wide', w, h, T: env.tone });
  for (const [down, c] of [[6, 'rgba(8,4,12,.55)'], ...side]) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (depth(x, y) > 0) p.hole(x, y + down, 1, 1).r(x, y + down, 1, 1, c);
  const rim = [];
  for (let y = 0; y < h; y++) {
    let from = 0;
    const last = edge[edge.length - 1][0];
    for (let x = 0; x < w; x++) {
      const d = depth(x, y);
      if (d <= 0) continue;
      if (d < last) p.r(x, y, 1, 1, edge.find(([to]) => d < to)[1]);
      if (d > fuse[0] && d <= fuse[1]) {
        const a = Math.atan2((x + 0.5 - w / 2) / w, (y + 0.5 - h / 2) / h);
        rim.push([x, y, a <= 0 ? -a : 2 * Math.PI - a]);
      }
      if (d >= last) { from = from || x; }
    }
    if (from) { let to = from; while (to < w && depth(to, y) >= last) to++; p.g.drawImage(top.c, from, y, to - from, 1, from, y, to - from, 1); }
  }
  env.trim?.(p, { w, h: high, shown: h, depth });
  rim.sort((a, b) => a[2] - b[2]);
  return { picture: p.c, rim, burnt: new Px(w, h), lit: -1, colour: '' };
}
/** Draws it, and what is left of the clock around its edge. Returns where the flame is. */
export function drawTable(stage, r, part, hot) {
  const P = pixelOf(stage), w = Math.round(r.w / P), h = Math.round(r.h / P), x = Math.round(r.x / P) * P, y = Math.round(r.y / P) * P;
  const t = kept(`${now.env.id} table ${w} ${h} ${!!r.open}`, () => makeTable(now.env, w, h, r.open));
  put(stage, t.picture, x, y, P);
  const n = Math.round(t.rim.length * part), colour = hot ? COL.coral : COL.gold;
  if (n) {
    if (n > t.lit || colour !== t.colour) { t.burnt.g.clearRect(0, 0, w, h); for (let i = 0; i < n; i++) t.burnt.r(t.rim[i][0], t.rim[i][1], 1, 1, colour); }
    else for (let i = n; i < t.lit; i++) t.burnt.hole(t.rim[i][0], t.rim[i][1], 1, 1);
    t.lit = n; t.colour = colour;
    put(stage, t.burnt.c, x, y, P);
  }
  const at = t.rim[Math.max(0, Math.min(t.rim.length - 1, n - 1))];
  return [x + (at[0] + 0.5) * P, y + (at[1] + 0.5) * P];
}
/** A table that runs off both sides: phones and tablets. */
export function drawSlab(stage, y, h, part, hot, end = true) {
  const env = now.env, P = pixelOf(stage), C = Math.ceil(stage.W / P), rows = Math.ceil(h / P) + 1, g = stage.g;
  const top = kept(`${env.id} slab ${C} ${rows}`, () => { const p = new Px(C, rows); env.surface(p, { kind: 'tall', w: C, h: rows, T: env.tone }); env.rail.forEach((c, i) => p.r(0, i, C, 1, c)); env.railTrim?.(p, C); return p.c; });
  g.save();
  g.beginPath();
  g.rect(-40, y - 20, stage.W + 80, h + 20);
  g.clip();
  put(stage, top, 0, y, P);
  g.restore();
  if (part > 0) {
    stage.box(0, y, stage.W * part, P * 2, hot ? COL.coral : COL.gold);
    stage.box(0, y + P * 2, stage.W * part, P, hot ? COL.red : COL.dk);
  }
  if (end) {
    stage.box(-40, y + h, stage.W + 80, stage.H - y - h + 40, env.front);
    stage.box(-40, y + h, stage.W + 80, P, env.rail[0]);
    stage.box(-40, y + h + P, stage.W + 80, P, env.rail[env.railDark ?? 2]);
  }
}
/** Something small on the table, in the free place beside the top row. (x, y) is its middle. */
export function drawThing(stage, x, y) {
  const env = now.env, P = pixelOf(stage);
  if (!env.thing) return;
  const c = kept(`${env.id} thing`, () => { const p = new Px(30, 30); env.thing(p); p.g.globalCompositeOperation = 'source-atop'; p.g.globalAlpha = 0.4; p.r(0, 0, 30, 30, env.tone.spot); return p.c; });
  put(stage, c, Math.round((x - 15 * P) / P) * P, Math.round((y - 15 * P) / P) * P, P);
}

/** The table's own pixels where cards and words go, for measuring contrast. */
export function surfaceOf(env, w, h, kind) { const p = new Px(w, h); env.surface(p, { kind, w, h, T: env.tone }); return p; }
