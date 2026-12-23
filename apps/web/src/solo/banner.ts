import { buzz, COL, feel, px, S, sprite, still, type Stage } from '../kit/index.ts';

/** A record falls: smaller than a scoop, since nobody else was there to see it. The word drops, sparks, a crown lands on it. */
export interface Banner {
  text: string;
  /** Stage time it started, -1 before that. */
  t: number;
  /** Stage time it began to leave, 0 before that. */
  gone: number;
}
const FALL = 0.17, CROWN = 0.45, LEAVE = 0.25;

export async function slam(s: Stage, y: () => number, banner: Banner, landed: () => void): Promise<void> {
  s.darkTo = 0.5;
  await s.wait(260);
  banner.t = s.T;
  await s.wait(FALL * 1000);
  S.slam(false);
  buzz([30, 30, 60]);
  s.jolt(10);
  s.hold(feel().stop);
  s.flare(0.2);
  s.spark(s.ox, y(), 34, [COL.lit, COL.gold, COL.cream, COL.red], 1.5);
  landed();
  await s.wait(CROWN * 1000);
  S.stamp();
  S.coin(6);
  s.jolt(4);
  s.spark(s.ox, y() - 62, 12, [COL.lit, COL.gold], 0.8);
  await s.wait(900);
  s.darkTo = 0;
  banner.gone = s.T;
  await s.wait(LEAVE * 1000);
}

export function drawBanner(s: Stage, b: Banner, y: number): void {
  if (b.t < 0) return;
  const g = s.g, t = s.T - b.t, fall = Math.min(1, t / FALL), after = t - FALL;
  const bounce = after > 0 && !still ? Math.exp(-after * 9) * Math.cos(after * 26) * 0.16 * (feel().shake || 0.3) : 0;
  const size = Math.min(76, (s.W - 24) / (b.text.length * 0.42)), half = px(size * 0.62), scale = (still ? 1 : 2.4 - 1.4 * fall) + bounce;
  g.save();
  g.globalAlpha = b.gone ? Math.max(0, 1 - (s.T - b.gone) / LEAVE) : fall;
  s.box(-40, px(y) - half, s.W + 80, half * 2, COL.night);
  s.box(-40, px(y) - half - 4, s.W + 80, 4, COL.gold);
  s.box(-40, px(y) + half, s.W + 80, 4, COL.gold);
  const crown = after - CROWN;
  if (crown > -0.2) {
    const drop = still ? 1 : Math.min(1, 1 + crown / 0.2), w = 54, h = 30;
    g.imageSmoothingEnabled = false;
    g.drawImage(sprite('crown'), px(s.ox - w / 2), px(y - half - h - 4 - (1 - drop * drop) * 160), w, h);
    g.imageSmoothingEnabled = true;
  }
  g.translate(s.ox, y);
  g.scale(scale, scale);
  s.text(b.text, 0, 0, size, COL.lit, { big: true, shadow: COL.dk, depth: 4 });
  g.restore();
}
