import type { SeatView } from '@scoop/protocol';
import { ROW_SIZES } from '@scoop/rules';
import { COL, faceSprite, feel, sprite, type Stage } from '../kit/index.ts';
import { signed, text } from '../text/index.ts';
import type { Rect } from './layout.ts';

/** Where the parts of a player's panel go. All numbers, so one panel can grow into another. */
export interface PanelShape extends Rect {
  face: number; faceX: number; faceY: number;
  nameX: number; nameY: number; nameSize: number; nameW: number;
  totalY: number; totalSize: number;
  gridX: number; gridY: number; cell: number;
  countX: number; countY: number; countSize: number;
}
const gridW = (cell: number) => cell * 5 + 4 * Math.max(2, cell * 0.3);

export function panelShape(r: Rect): PanelShape {
  if (r.w > 200) { // one line: face, name and points, cards at the far end
    const face = (r.h - 20) / 28, nameX = 24 * face + 26, cell = Math.min(14, (r.h - 22) / 4.6), size = r.h > 90 ? 24 : 19;
    return { ...r, face, faceX: 11, faceY: 10, nameX, nameY: r.h * 0.2, nameSize: size, nameW: r.w - nameX - gridW(cell) - 24, totalY: r.h * 0.5, totalSize: size * 1.6, gridX: r.w - 14 - gridW(cell), gridY: (r.h - cell * 4.6) / 2, cell, countX: nameX, countY: r.h * 0.81, countSize: size * 0.86 };
  }
  if (r.h > 110) { // a block: cards below the face
    return { ...r, face: 2.1, faceX: 10, faceY: 11, nameX: 70, nameY: 25, nameSize: 19, nameW: r.w - 76, totalY: 49, totalSize: 33, gridX: 11, gridY: 86, cell: 8, countX: 11 + gridW(8) + 9, countY: 104, countSize: 17 };
  }
  const face = Math.min(2.1, (r.h - 10) / 28), nameX = 24 * face + 14, small = r.h < 82, cell = small ? 4.8 : r.h * 0.075;
  return { ...r, face, faceX: 6, faceY: 5, nameX, nameY: small ? 10 : r.h * 0.17, nameSize: small ? 15 : 18, nameW: r.w - nameX - 6, totalY: small ? 25 : r.h * 0.43, totalSize: small ? 20 : 26, gridX: nameX, gridY: r.h - (small ? 4 : 6) - cell * 4.55, cell, countX: nameX + gridW(cell) + 8, countY: r.h - 6 - cell * 2.3, countSize: r.w > 150 ? 16 : 0 };
}
/** Moves `now` part of the way to `to`. */
export function blend<T extends object>(now: T, to: T, part: number): void {
  for (const key of Object.keys(to) as (keyof T)[]) (now[key] as number) += ((to[key] as number) - (now[key] as number)) * part;
}

/** What moves on a panel. `v` is a push: down is positive. */
export interface Seat { shape: PanelShape; view: SeatView; hop: number; v: number; setAt: number }

const greys = new Map<string, HTMLCanvasElement>();
/** Canvas filters do not work in Safari, so this is done by hand, once. */
export function greyFace(face: SeatView['face']): HTMLCanvasElement {
  let c = greys.get(face);
  if (!c) {
    const from = faceSprite(face), g = (c = document.createElement('canvas')).getContext('2d')!;
    c.width = from.width;
    c.height = from.height;
    g.drawImage(from, 0, 0);
    const image = g.getImageData(0, 0, c.width, c.height), d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11) * 0.6;
      d[i] = v + 26; d[i + 1] = v + 20; d[i + 2] = v + 38;
    }
    g.putImageData(image, 0, 0);
    greys.set(face, c);
  }
  return c;
}

/** Text no wider than `w`. It gets smaller first, then shorter. */
export function fit(stage: Stage, t: string, x: number, y: number, size: number, w: number, colour: string): void {
  const g = stage.g, width = () => { g.font = `${size}px 'Jersey 10', monospace`; return g.measureText(t).width; };
  while (size > 14 && width() > w) size--;
  if (width() > w) { while (t.length > 1 && width() > w - 6) t = t.slice(0, -1); t += '…'; }
  stage.text(t, x, y, size, colour, { align: 'left' });
}

export function frame(stage: Stage, r: Rect, fill: string, rim: string, low = rim, thick = 4): void {
  stage.box(r.x, r.y - thick, r.w, r.h + thick * 2, rim);
  stage.box(r.x - thick, r.y, r.w + thick * 2, r.h, rim);
  if (low !== rim) stage.box(r.x, r.y + r.h, r.w, thick, low);
  stage.box(r.x, r.y, r.w, r.h, fill);
}

export function drawPanel(stage: Stage, seat: Seat, place: string | null, crown: boolean, now: number): void {
  const { shape: p, view } = seat, g = stage.g, away = view.away || !view.connected;
  const rim = view.set && !away ? COL.gold : away ? COL.panelEdge : '#8a6aa6';
  g.save();
  g.translate(p.x, p.y + seat.hop * 0.1);
  stage.box(0, p.h + 4, p.w + 4, 4, '#0c0812');
  frame(stage, { x: 0, y: 0, w: p.w, h: p.h }, away ? '#1d1428' : COL.panel, rim, view.set && !away ? COL.dk : COL.panelEdge, 3);
  const fw = 24 * p.face, fh = 28 * p.face, fy = p.faceY + seat.hop * 0.06;
  g.drawImage(away ? greyFace(view.face) : faceSprite(view.face), p.faceX, fy, fw, fh);
  if (crown && !away) g.drawImage(sprite('crown'), p.faceX + fw * 0.24, fy - fw * 0.2, fw * 0.52, fw * 0.29);
  if (place && p.h > 74 && !away) {
    g.font = "15px 'Jersey 10'";
    const w = g.measureText(place).width + 9;
    stage.box(p.faceX - 5, fy + fh - 11, w, 14, COL.cream);
    stage.box(p.faceX - 5, fy + fh + 3, w, 3, '#c9a97c');
    stage.text(place, p.faceX - 5 + w / 2, fy + fh - 4, 15, COL.ink);
  }
  fit(stage, view.name, p.nameX, p.nameY, p.nameSize, p.nameW, away ? COL.lilac : COL.cream);
  if (away) {
    const left = view.heldUntil === null || view.away ? 0 : view.heldUntil - now;
    // Away keeps their points. Only a lost signal shows the bars and the countdown.
    if (view.away) stage.text(signed(view.total), p.nameX, p.totalY, p.totalSize, '#8d7f9c', { align: 'left' });
    else for (let i = 0; i < 4; i++) stage.box(p.nameX + i * 6, p.totalY + 5 - i * 4, 4, 4 + i * 4, COL.panelEdge);
    if (!view.away) for (const [x, y] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]] as const) stage.box(p.nameX + 24 + x * 3, p.totalY - 9 + y * 3, 3, 3, COL.coral);
    fit(stage, left > 0 ? clockText(left / 1000) : text.arrange.away, p.w > 200 || p.h <= 110 ? p.nameX : p.gridX, p.h > 110 ? p.countY : p.h * 0.82, Math.min(24, p.h * 0.32), p.nameW, view.away ? COL.lilac : COL.coral);
  } else {
    // A narrow panel has no room for both the cards and the tag. All 13 are there anyway.
    const tagged = view.set && p.w <= 200 && p.h <= 110;
    stage.text(signed(view.total), p.nameX, p.totalY, p.totalSize, view.total < 0 ? COL.coral : COL.lit, { align: 'left' });
    // How many, never which: it fills from the top left whatever they placed.
    const step = p.cell + Math.max(2, p.cell * 0.3), high = p.cell * 1.3;
    let n = 0;
    if (!tagged) ROW_SIZES.forEach((size, row) => {
      for (let i = 0; i < size; i++) {
        const x = p.gridX + (i + (5 - size) / 2) * step, y = p.gridY + row * p.cell * 1.62, on = n++ < view.placed || view.set, edge = Math.max(1, p.cell * 0.14);
        stage.box(x, y, p.cell, high, on ? COL.cream : COL.panelEdge);
        stage.box(x + edge, y + edge, p.cell - edge * 2, high - edge * 2, on ? '#c8405a' : '#1c1428');
      }
    });
    if (p.countSize > 8 && !view.set) stage.text(text.arrange.placed(view.placed), p.countX, p.countY, p.countSize, COL.lilac, { align: 'left' });
  }
  if (view.set && !away) {
    const k = 1 + Math.exp(-(stage.T - seat.setAt) * 10) * 0.8 * (feel().shake ? 1 : 0.4);
    g.translate(...(p.w <= 200 && p.h <= 110 ? [p.gridX + 20, p.gridY + p.cell * 2.3] : [p.countX + 19, p.countY]) as [number, number]);
    g.scale(k, k);
    stage.box(-19, -10, 38, 20, COL.lit);
    stage.text(text.arrange.setTag, 0, 0, 20, COL.ink);
  }
  g.restore();
}

/** 1:12, or 0:08. */
export const clockText = (seconds: number): string => {
  const k = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(k / 60)}:${String(k % 60).padStart(2, '0')}`;
};
