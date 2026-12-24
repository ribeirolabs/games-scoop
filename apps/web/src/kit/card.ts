import type { Card } from 'poker-hands';
import { settings } from '../settings.ts';
import { COL, feel } from './feel.ts';
import { cardCell, sprite } from './sprites.ts';
import { still, type Stage } from './stage.ts';

/** Card size in stage units at scale 1. */
export const CW = 58;
export const CH = 86;

/** A card that moves on springs. Set the t* targets and nudge the v* speeds; `stepCard` does the rest. */
export interface CardBody {
  id: Card | null;
  x: number; y: number; vx: number; vy: number; tx: number; ty: number;
  s: number; vs: number; ts: number;
  r: number; vr: number; tr: number;
  /** 0 face down, 1 face up. */
  f: number; tf: number;
  lift: number; held: boolean;
  /** Has a gold rim. */
  picked?: boolean;
  grey: number; tgrey: number;
  z: number;
  seed: number;
}
/** `id` null is a card nobody may see yet. It can only be drawn face down. */
export const newCard = (id: Card | null, x: number, y: number): CardBody => ({
  id, x, y, vx: 0, vy: 0, tx: x, ty: y, s: 0.9, vs: 0, ts: 1, r: 0, vr: 0, tr: 0, f: 0, tf: 0, lift: 0, held: false, grey: 0, tgrey: 0, z: 0, seed: Math.random() * 9,
});

/** `spring` replaces the feel's own numbers, as when cards are swept away. */
export function stepCard(c: CardBody, dt: number, spring?: { k: number; d: number }): void {
  const f = feel(), k = spring?.k ?? (c.held ? 620 : f.k), d = spring?.d ?? (c.held ? 34 : f.d);
  c.vx += ((c.tx - c.x) * k - c.vx * d) * dt;
  c.vy += ((c.ty - c.y) * k - c.vy * d) * dt;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  const lean = Math.max(-0.32, Math.min(0.32, c.vx * 0.00045 * f.tilt));
  c.vr += ((c.tr + lean - c.r) * 260 - c.vr * (f.d * 0.72)) * dt;
  c.r += c.vr * dt;
  c.vs += ((c.ts - c.s) * 420 - c.vs * (f.d * 0.8)) * dt;
  c.s = Math.max(0.2, c.s + c.vs * dt);
  c.f += Math.max(-dt * 6.5, Math.min(dt * 6.5, c.tf - c.f));
  c.lift += ((c.held ? 1 : 0) - c.lift) * Math.min(1, dt * 16);
  c.grey += (c.tgrey - c.grey) * Math.min(1, dt * 12);
}

export function drawCard(stage: Stage, c: CardBody): void {
  const g = stage.g, T = stage.T;
  const s = c.s * (1 + c.lift * 0.02), wobble = still ? 0 : Math.sin(T * 1.7 + c.seed) * 0.012 * feel().tilt;
  const turn = Math.cos((1 - c.f) * Math.PI), squash = Math.max(0.04, Math.abs(turn));
  const y = c.y + (still ? 0 : Math.sin(T * 1.3 + c.seed * 2) * 0.9);
  g.save();
  g.translate(c.x + (c.x - stage.ox) * 0.02 + c.lift * 6, y + 5 + c.lift * 16);
  g.rotate(c.r + wobble);
  g.scale(s * squash, s);
  stage.box(-CW / 2, -CH / 2, CW, CH, 'rgba(18,8,20,.42)');
  g.restore();
  g.save();
  g.translate(c.x, y);
  g.rotate(c.r + wobble);
  g.scale(s * squash, s);
  if (c.picked) {
    stage.box(-CW / 2 - 5, -CH / 2 - 5, CW + 10, CH + 10, COL.ink);
    stage.box(-CW / 2 - 4, -CH / 2 - 4, CW + 8, CH + 8, COL.gold);
  }
  if (turn > 0 && c.id) g.drawImage(sprite(settings().fourColours ? 'cards' : 'cards-two'), ...cardCell(c.id), -CW / 2, -CH / 2, CW, CH);
  else {
    stage.box(-CW / 2, -CH / 2, CW, CH, COL.cream);
    g.drawImage(sprite(`back-${settings().back}`), -CW / 2 + 3, -CH / 2 + 3, CW - 6, CH - 6);
  }
  if (c.grey > 0.02) {
    g.globalAlpha = c.grey * 0.55;
    stage.box(-CW / 2, -CH / 2, CW, CH, COL.night);
    g.globalAlpha = 1;
  }
  g.restore();
}
