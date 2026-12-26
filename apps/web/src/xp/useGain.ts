import { useLayoutEffect, useRef, useState } from 'react';
import { settings, systemWantsLessMotion } from '../settings.ts';
import { fill, still, type Frame } from './fill.ts';
import { experience, gainOf, saw, unseen, useExperience } from './store.ts';
import type { Earned } from './xp.ts';

/** What opened waits this long after the bar has landed, so one does not cover the other. */
const NEWS = 900, SOON = 300;

export interface Gain {
  /** The bar and the words as they are now. */
  frame: Frame;
  /** Only while and after it filled here: what is new, and where it started. */
  fresh: { gain: number; from: number } | null;
  /** The bar is on its way. */
  filling: boolean;
  /** All there is to see has been seen, and what it opened may show. */
  settled: boolean;
}

/**
 * Fills the bar once `shown`, if any of this is new and was never shown on this device. Otherwise it is simply how things are.
 * Pressing any button ends it: whoever goes on does not wait for it.
 */
export function useGain(earned: readonly (Earned | null)[], shown: boolean, pause: number): Gain {
  const { xp } = useExperience(), about = earned.map((e) => e?.key).join('|');
  const [play, setPlay] = useState<{ gain: number; from: number; frame: Frame; filling: boolean } | null>(null), [settled, setSettled] = useState(false);
  const what = useRef(earned);
  what.current = earned;

  useLayoutEffect(() => {
    setPlay(null);
    setSettled(false);
    if (!shown) return;
    let running: ReturnType<typeof fill> | null = null, timer = 0, playing = false;
    const start = () => {
      // Asked again on coming back to the page: another tab may have shown it in the meantime.
      const news = what.current.filter((e) => unseen(e)), gain = gainOf(news), to = experience().xp, from = to - gain;
      if (!gain) { setPlay(null); setSettled(true); return; }
      const put = (frame: Frame, filling: boolean) => setPlay({ gain, from, frame, filling });
      // Nobody is looking. It keeps until someone is.
      if (document.hidden) { put(still(from), true); return; }
      playing = true;
      running = fill({
        from, to, pause, less: settings().lessMotion || systemWantsLessMotion,
        show: (frame) => put(frame, true),
        begun: () => saw(news),
        done: (cut) => {
          playing = false;
          put(still(to), false);
          // Also when cut short: the press may be about to take the page away, and what opened must not count as told then.
          timer = window.setTimeout(() => setSettled(true), cut && !settings().lessMotion && !systemWantsLessMotion ? SOON : NEWS);
        },
      });
    };
    const look = () => { if (document.hidden) { if (playing) running?.finish(); } else if (!running) start(); };
    const press = (e: Event) => { if (playing && e.target instanceof Element && e.target.closest('button, a')) running?.finish(); };
    document.addEventListener('visibilitychange', look);
    addEventListener('click', press, true);
    start();
    return () => {
      document.removeEventListener('visibilitychange', look);
      removeEventListener('click', press, true);
      running?.drop();
      clearTimeout(timer);
    };
  }, [shown, about, pause]);

  return { frame: play?.filling ? play.frame : still(xp), fresh: play && { gain: play.gain, from: play.from }, filling: !!play?.filling, settled };
}
