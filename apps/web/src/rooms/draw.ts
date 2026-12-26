import { COL, still, type Stage } from '../kit/index.ts';
import { settings } from '../settings.ts';
import { ART, Px } from './pixels.ts';
import { room } from './rooms.ts';
import type { Plan, Room, Scenery } from './types.ts';

/** Puts a place under a scene. A picture is painted once, in art pixels, and then only copied to the screen. */
interface Rect { x: number; y: number; w: number; h: number }
/** Where the table is, in stage units. */
export type Around = { kind: 'tall'; /** The free place in the strip. */ hx: number } | { kind: 'wide'; table: Rect; /** Where the buttons begin. */ bar: number; open: boolean; alone?: boolean };

/** How often what moves in a room is painted again. The cards move at the screen's own pace. */
const STEPS = 15;
/** Where the floor's things stand on, when there is room for all of it. */
const FLOOR = 144;

const shelf = new Map<string, unknown>();
/** The last few pictures. A turned phone or another place needs new ones. */
function kept<T>(key: string, make: () => T): T {
  const v = (shelf.get(key) as T | undefined) ?? make();
  shelf.delete(key);
  shelf.set(key, v);
  if (shelf.size > 14) shelf.delete(shelf.keys().next().value!);
  return v;
}

/** An art pixel in stage units, as a whole number of the screen's. */
export function pixelOf(stage: Stage): number {
  const k = stage.canvas.width / stage.W || 1;
  return Math.max(1, Math.round(ART * k)) / k;
}
function put(stage: Stage, c: HTMLCanvasElement, x: number, y: number, P: number, rows = c.height): void {
  const { g } = stage, h = Math.min(rows, c.height);
  g.imageSmoothingEnabled = false;
  g.drawImage(c, 0, 0, c.width, h, x, y, c.width * P, h * P);
  g.imageSmoothingEnabled = true;
}

// ---------- the room
/** What is on screen now. Only one room is, so one picture is enough. */
let view: { key: string; step: number; p: Px } | null = null;

/** `until`: below this the table covers it. */
export function drawRoom(stage: Stage, around: Around, until = stage.H): void {
  const at = room(), P = pixelOf(stage), q = (v: number) => Math.round(v / P);
  const C = Math.ceil(stage.W / P), H = Math.ceil(stage.H / P);
  const m: Plan = { kind: around.kind, C, H, tl: 0, tr: C, tt: 0, bar: H, lx: 0, rx: 0, hx: 0, open: false, alone: false };
  if (around.kind === 'tall') m.hx = q(around.hx);
  else {
    const { table, bar, open, alone = false } = around;
    Object.assign(m, { tl: q(table.x), tr: q(table.x + table.w), tt: q(table.y), bar: q(bar), open, alone });
    m.lx = Math.round(m.tl / 2);
    // Alone, the table goes on to the right edge: whatever stands there is out of sight.
    m.rx = alone ? C + 60 : Math.round((m.tr + C) / 2);
  }
  put(stage, compose(at, m), 0, 0, P, Math.ceil(until / P) + 1);
}
function compose(at: Room, m: Plan): HTMLCanvasElement {
  const s = at.scenery!, key = `${at.id} ${JSON.stringify(m)}`, quiet = still || settings().lessMotion, step = quiet ? -1 : Math.floor((performance.now() / 1000) * STEPS);
  if (view?.key === key && view.step === step) return view.p.c;
  // A low screen has less room above the buttons. Rows in the middle go, so that what stands on the floor still shows.
  const lift = m.kind === 'wide' && m.bar < m.H ? Math.max(0, FLOOR - m.bar) : 0, cut = s.spare;
  const picture = kept(`${key} room`, () => {
    const p = new Px(m.C, m.H + lift);
    s[m.kind](p, m);
    return p.c;
  });
  if (view?.key !== key) view = { key, step, p: new Px(m.C, m.H) };
  view.step = step;
  const { g } = view.p, t = quiet ? 7 : step / STEPS;
  const part = (y: number, h: number, up: number) => {
    g.save();
    g.beginPath();
    g.rect(0, y, m.C, h);
    g.clip();
    g.translate(0, -up);
    g.fillStyle = at.wall;
    g.fillRect(0, y + up, m.C, h);
    s.behind?.(g, m, t);
    g.drawImage(picture, 0, 0);
    s.above?.(g, m, t);
    g.restore();
  };
  if (lift) { part(0, cut, 0); part(cut, m.H - cut, lift); } else part(0, m.H, 0);
  return view.p.c;
}

// ---------- a table that stands free
interface Table { picture: HTMLCanvasElement; rim: [x: number, y: number, along: number][]; burnt: Px; lit: number; colour: string }

/** How far inside the edge a pixel is. Zero and below is outside. */
function depthOf([kind, n]: Scenery['shape'], w: number, h: number): (x: number, y: number) => number {
  const cx = w / 2, cy = h / 2;
  return (x, y) => {
    const dx = Math.abs(x + 0.5 - cx), dy = Math.abs(y + 0.5 - cy);
    if (kind === 'cut') return Math.min(cx - dx, cy - dy, (cx + cy - n - dx - dy) / 1.414);
    const qx = dx - (cx - n), qy = dy - (cy - n);
    return n - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
  };
}
/** `on`: it goes on below the screen. */
function makeTable({ tone, scenery }: Room, w: number, h: number, on: boolean): Table {
  const s = scenery!, all = on ? h + 40 : h, depth = depthOf(s.shape, w, all), p = new Px(w, h + 6), top = new Px(w, h), rim: Table['rim'] = [], last = s.edge.at(-1)![0];
  const row = (y: number, from: number) => { let a = 0; while (a < w && depth(a, y) <= from) a++; return a; }; // both sides are the same
  s.surface(top, { w, h, tone, kind: 'wide' });
  for (const [down, c] of [[6, 'rgba(8,4,12,.55)'] as const, ...s.side]) for (let y = 0; y < h; y++) { const a = row(y, 0); if (a < w) p.hole(a, y + down, w - 2 * a, 1).r(a, y + down, w - 2 * a, 1, c); }
  for (let y = 0; y < h; y++) {
    const inner = row(y, last - 1e-9);
    for (let x = 0; x < w; x++) {
      if (x === inner && inner < w / 2) { p.g.drawImage(top.c, x, y, w - 2 * x, 1, x, y, w - 2 * x, 1); x = w - 1 - inner; continue; }
      const d = depth(x, y);
      if (d <= 0) continue;
      p.r(x, y, 1, 1, s.edge.find(([to]) => d < to)?.[1] ?? s.edge.at(-1)![1]);
      if (d <= s.fuse[0] || d > s.fuse[1]) continue;
      // Along the edge from the bottom middle, clockwise.
      const a = Math.atan2((x + 0.5 - w / 2) / w, (y + 0.5 - h / 2) / h);
      rim.push([x, y, a <= 0 ? -a : 2 * Math.PI - a]);
    }
  }
  s.trim?.(p, { w, h: all, shown: h, depth });
  rim.sort((a, b) => a[2] - b[2]);
  return { picture: p.c, rim, burnt: new Px(w, h), lit: 0, colour: '' };
}
/** The table and what is left of the clock around it. Returns where the flame is. */
export function drawTable(stage: Stage, r: Rect, part = 0, hot = false, on = false): [x: number, y: number] {
  const at = room(), P = pixelOf(stage), w = Math.round(r.w / P), h = Math.round(r.h / P), x = Math.round(r.x / P) * P, y = Math.round(r.y / P) * P;
  const t = kept(`${at.id} table ${w} ${h} ${on}`, () => makeTable(at, w, h, on));
  put(stage, t.picture, x, y, P);
  const n = Math.round(t.rim.length * part), colour = hot ? COL.coral : COL.gold;
  if (n > t.lit || colour !== t.colour) {
    t.burnt.hole(0, 0, w, h);
    for (let i = 0; i < n; i++) t.burnt.r(t.rim[i]![0], t.rim[i]![1], 1, 1, colour);
  } else for (let i = n; i < t.lit; i++) t.burnt.hole(t.rim[i]![0], t.rim[i]![1], 1, 1);
  t.lit = n;
  t.colour = colour;
  if (n) put(stage, t.burnt.c, x, y, P);
  const end = t.rim[Math.max(0, n - 1)]!;
  return [x + (end[0] + 0.5) * P, y + (end[1] + 0.5) * P];
}

/** The edge of that table, clockwise from the middle of the bottom, and how wide each pixel is. The same list until something changes. */
export function rimOf(stage: Stage, r: Rect): { rim: [x: number, y: number][]; P: number } {
  const at = room(), P = pixelOf(stage), w = Math.round(r.w / P), h = Math.round(r.h / P), x = Math.round(r.x / P) * P, y = Math.round(r.y / P) * P;
  return kept(`${at.id} edge ${w} ${h} ${x} ${y}`, () => ({ P, rim: kept(`${at.id} table ${w} ${h} false`, () => makeTable(at, w, h, false)).rim.map(([a, b]): [number, number] => [x + a * P, y + b * P]) }));
}

// ---------- a table that fills the screen
/** From `y` to the bottom of the screen, rim first. The picture does not depend on `y`, so it can slide. */
export function drawSlab(stage: Stage, y: number, rim = true): void {
  const at = room(), s = at.scenery!, P = pixelOf(stage), C = Math.ceil(stage.W / P), H = Math.ceil(stage.H / P);
  const c = kept(`${at.id} slab ${C} ${H} ${rim}`, () => {
    const p = new Px(C, H);
    p.r(0, 0, C, H, at.tone.base);
    s.surface(p, { w: C, h: H * 0.8, tone: at.tone, kind: 'tall' });
    // The light may stop short, the grain should not.
    const rest = Math.floor(H * 0.8);
    p.g.drawImage(p.c, 0, rest - (H - rest), C, H - rest, 0, rest, C, H - rest);
    if (rim) { s.rail.forEach((colour, i) => p.r(0, i, C, 1, colour)); s.railTrim?.(p, C); }
    return p.c;
  });
  put(stage, c, 0, y, P, Math.ceil((stage.H - y) / P) + 1);
}
/** Straight wood, or whatever the table is made of, as thick as on a phone. */
export function drawRim(stage: Stage, x: number, y: number, w: number): void {
  const { rim, rimLow } = room(), P = pixelOf(stage);
  stage.box(x, y, w, P, rim);
  stage.box(x, y + P, w, P, rimLow);
}
/** A small board with the same rim all around: two hands, and the results. (x, y) to (x + w, y + h) is inside it. */
export function drawBoard(stage: Stage, x: number, y: number, w: number, h: number): void {
  const at = room(), s = at.scenery!, P = pixelOf(stage), a = Math.round(w / P), b = Math.round(h / P);
  const c = kept(`${at.id} board ${a} ${b}`, () => {
    const p = new Px(a + 4, b + 6);
    p.r(2, 2, a, b + 4, 'rgba(8,4,12,.55)').r(1, 0, a + 2, b + 4, at.rim).r(0, 1, a + 4, b + 2, at.rim).r(1, b + 3, a + 2, 1, at.rimLow);
    const top = new Px(a, b);
    s.surface(top, { w: a, h: b, tone: at.tone, kind: 'flat' });
    p.g.drawImage(top.c, 2, 2);
    return p.r(2, 2, a, 1, at.rimLow).r(2, 2, 1, b, at.rimLow).c;
  });
  put(stage, c, x - 2 * P, y - 2 * P, P);
}
/** Something small on the table. (x, y) is its middle. It is dimmed, so the cards stay the brightest. */
export function drawThing(stage: Stage, x: number, y: number): void {
  const at = room(), P = pixelOf(stage), snap = (v: number) => Math.round((v - 15 * P) / P) * P;
  put(stage, kept(`${at.id} thing`, () => thingOf(at)), snap(x), snap(y), P);
}
function thingOf({ scenery, tone }: Room): HTMLCanvasElement {
  const p = new Px(30, 30);
  scenery!.thing(p);
  p.g.globalCompositeOperation = 'source-atop';
  p.g.globalAlpha = 0.4;
  return p.r(0, 0, 30, 30, tone.spot).c;
}

// ---------- a small picture
export const PICTURE = { w: 104, h: 128 };
/** A corner of the place, for choosing one. Drawn at one screen pixel for each of its own. */
export function pictureOf(at: Room): HTMLCanvasElement {
  const out = new Px(PICTURE.w, PICTURE.h), m: Plan = { kind: 'wide', C: 320, H: 200, tl: 53, tr: 267, tt: 21, bar: 200, lx: 27, rx: 294, hx: 0, open: true, alone: false };
  const all = new Px(m.C, m.H), g = all.g;
  all.r(0, 0, m.C, m.H, at.wall);
  if (at.scenery) {
    const p = new Px(m.C, m.H);
    at.scenery.wide(p, m);
    at.scenery.behind?.(g, m, 7);
    g.drawImage(p.c, 0, 0);
    at.scenery.above?.(g, m, 7);
    g.drawImage(makeTable(at, 214, 122, false).picture, 53, 21);
    g.drawImage(thingOf(at), 218, 34);
  } else {
    // The lamp, the table under it and the cat, as they are when you play alone.
    const table = makeTable({ ...at, scenery: OLD_TABLE }, 214, 104, false);
    all.bitmap('lamp', 246, 34);
    g.drawImage(table.picture, 70, 36);
    all.r(266, 128, 54, 2, '#8c4c24').r(266, 130, 54, 1, '#4d2518').bitmap('cat', 268, 128).bitmap('mug', 304, 128);
  }
  out.g.drawImage(all.c, -216, -13);
  return out.c;
}
const OLD_TABLE: Scenery = {
  shape: ['round', 50], fuse: [0, 0], side: [[4, '#0c0812'], [2, '#5a2c1c']], edge: [[6, '#a35a2a'], [8, '#3a1220'], [11, '#591c35'], [12.5, '#a8505f']], rail: [], spare: 0,
  surface: (p, { w, h, tone }) => { p.r(0, 0, w, h, tone.base); }, wide() {}, tall() {}, thing() {},
};
