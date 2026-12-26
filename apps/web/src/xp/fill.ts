import { S } from '../kit/sound.ts';
import { buzz } from '../kit/feel.ts';
import { levelOf, xpFor } from './xp.ts';

/** The bar filling after a gain: what is seen when, and the clock that runs it. No screen or storage here. */
export interface Frame {
  /** In ms from the start. */
  at: number;
  /** A step up, a new level with the bar still full, or the bar empty again after it. */
  kind: 'step' | 'level' | 'empty';
  xp: number;
  level: number;
  /** How full the bar is, 0 to 1. */
  part: number;
  /** Still to go to the next level. */
  left: number;
  /** How high this step sounds. The last one of every gain is 10, so a small gain starts higher and is over sooner. */
  note: number;
}
/** Between two steps, a full bar before the level turns, and how long that moment lasts. It gets shorter when there are many. */
const STEP = 50, FULL = 90, LEVEL = 520, LEVELS = 1000, TOP = 10;

/** `kind` and `note` do not matter for a bar that stands still. */
export function still(xp: number): Frame {
  const { level, into, of } = levelOf(xp);
  return { at: 0, kind: 'step', xp, level, part: into / of, left: of - into, note: TOP };
}

/** Everything between two amounts, after a pause of `at` ms. The last one is where it ends. Empty when nothing was gained. */
export function framesOf(from: number, to: number, at = 0): Frame[] {
  const gain = to - from, frames: Frame[] = [];
  if (gain <= 0) return frames;
  // 10 is 5 short steps, 60 and more is 16.
  const steps = Math.min(gain, Math.max(5, Math.min(16, Math.round(3 + gain / 4.5)))), climb = Math.min(TOP, steps) / steps;
  let { level } = levelOf(from);
  const hold = Math.min(LEVEL, LEVELS / Math.max(1, levelOf(to).level - level));
  for (let k = 1; k <= steps; k++) {
    const xp = from + Math.round((gain * k) / steps), note = TOP - Math.round((steps - k) * climb);
    let turned = 0;
    while (xpFor(level + 1) <= xp) {
      turned = xpFor(++level);
      frames.push({ at, kind: 'step', xp: turned, level: level - 1, part: 1, left: 0, note });
      at += FULL;
      frames.push({ ...still(turned), at, kind: 'level', part: 1, note });
      at += hold;
      frames.push({ ...still(turned), at, kind: 'empty', note });
      at += STEP;
    }
    if (xp > turned) { frames.push({ ...still(xp), at, note }); at += STEP; }
  }
  return frames;
}

interface Filling {
  from: number;
  to: number;
  /** How long the points stand there first. */
  pause: number;
  /** Less motion: the end at once, with one short sound. */
  less: boolean;
  show(frame: Frame): void;
  /** It has begun, so it counts as seen. */
  begun(): void;
  /** Once, with the last frame on the screen. `cut` when someone did not wait for it. */
  done(cut: boolean): void;
}
/** Runs it. `finish` goes to the end at once, without a sound. `drop` stops it and tells nobody. */
export function fill({ from, to, pause, less, show, begun, done }: Filling): { finish(): void; drop(): void } {
  const frames = framesOf(from, to, pause), last = frames.at(-1), levels = frames.some((f) => f.kind === 'level');
  let next = 0, t = 0, before = performance.now(), timer = 0, over = false;
  const end = (cut: boolean) => {
    if (over) return;
    over = true;
    cancelAnimationFrame(timer);
    if (next === 0) begun();
    if (cut) show(last ?? still(to));
    done(cut);
  };
  const tick = () => {
    const now = performance.now();
    // A page that stood still goes on where it was, instead of playing everything it missed at once.
    t += Math.min(100, now - before);
    before = now;
    const due = frames.slice(next).filter((f) => f.at <= t), at = due.at(-1);
    if (at) {
      if (next === 0) begun();
      next += due.length;
      if (due.some((f) => f.kind === 'level')) { S.level(false); buzz([20, 50, 30]); }
      else if (at.kind === 'step') at === last ? S.gained(to - from) : S.gain(at.note);
      show(at);
    }
    if (next < frames.length) timer = requestAnimationFrame(tick);
    else end(false);
  };
  if (less || !last) {
    if (last) levels ? S.level(true) : S.gained(0);
    end(true);
  } else {
    show(still(from));
    timer = requestAnimationFrame(tick);
  }
  return { finish: () => end(true), drop: () => { over = true; cancelAnimationFrame(timer); } };
}
