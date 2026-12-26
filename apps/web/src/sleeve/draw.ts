import type { Special } from '@scoop/rules';
import { COL, feel, sprite, still, type CardBody, type Stage } from '../kit/index.ts';

/** How wide a special card is at scale 1, in stage units, and how high. The drawing is 42 by 62. */
export const SW = 114, SH = (SW * 62) / 42;
/** With less motion cards are in their place at once, and nothing shines or turns. */
export const calm = (): boolean => still || !feel().shake;

export interface SpecialLook { /** 0 to 1: how far it steps back into the dark. */ dim?: number; /** 0 to 1: a gold light around it. */ glow?: number }
/** A special card on its springs: face down while `f` is 0. null is a blank. */
export function drawSpecial(s: Stage, c: CardBody, card: Special | null, { dim = 0, glow = 0 }: SpecialLook = {}): void {
  const g = s.g, turn = Math.cos((1 - c.f) * Math.PI), squash = Math.max(0.04, Math.abs(turn)), w = SW, h = SH;
  g.save();
  g.translate(c.x, c.y);
  g.rotate(c.r);
  g.scale(c.s * squash, c.s);
  if (glow > 0) for (let i = 5; i > 0; i--) {
    g.globalAlpha = glow * 0.09;
    s.box(-w / 2 - i * 6, -h / 2 - i * 6, w + i * 12, h + i * 12, COL.lit);
  }
  g.globalAlpha = 0.42;
  s.box(-w / 2 + 3, -h / 2 + 8, w, h, '#12080e');
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = false;
  g.drawImage(sprite(`special-${turn < 0 ? 'back' : (card ?? 'blank')}`), -w / 2, -h / 2, w, h);
  g.imageSmoothingEnabled = true;
  if (dim > 0) { g.globalAlpha = dim; s.box(-w / 2, -h / 2, w, h, COL.night); }
  g.restore();
}

/** Light behind something won. Turns so slowly that nobody follows it. */
export function drawRays(s: Stage, x: number, y: number, r: number, alpha: number): void {
  if (alpha < 0.01) return;
  const g = s.g;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = COL.lit;
  g.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + s.T * 0.06, b = a + 0.2;
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r);
  }
  g.fill();
  g.restore();
}
export const SPARKS = [COL.lit, COL.gold, COL.cream, COL.coral];
