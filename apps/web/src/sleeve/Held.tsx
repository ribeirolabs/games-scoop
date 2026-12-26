import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { Special } from '@scoop/rules';
import { useMedia } from '../ui/hooks.ts';
import { S, spriteUrl } from '../kit/index.ts';
import { text } from '../text/index.ts';
import { calm } from './draw.ts';
import './sleeve.css';

/** Where the line and the button begin with 0, 1 and 2 cards in the corner, in screen pixels. */
export const SIDE = [12, 110, 178] as const;
export const sideOf = (held: number, size: number): number => 12 + (SIDE[Math.min(held, SIDE.length - 1)]! - 12) * size;
/** Larger on a tablet held upright, where everything is. */
export const useHeldSize = (): number => (useMedia('(min-width: 600px) and (min-height: 700px)') ? 1.3 : 1);
/** Upright: `top` is the lower edge of the table. */
export const upright = (size: number, top: string): CSSProperties => ({ '--w': `${84 * size}px`, '--x': `${10 * size}px`, '--next': `${70 * size}px`, '--y': top }) as CSSProperties;
/** On a computer, or a phone on its side: under the board with the score. `x` is from the left, in pixels. */
export const sideways = (w: number, x: number): CSSProperties => ({ '--w': `${w}px`, '--x': `${x}px`, '--next': `${w * 0.82}px`, '--y': `calc(100% - ${w * 1.33}px)` }) as CSSProperties;
/** The words of a line as large as they fit, in letters of at most `size`. */
export const fitLine = (words: string, width: number, size: number): number => Math.min(size, width / (words.length * 0.385));

export interface HeldProps {
  held: readonly Special[];
  /** Lifted out, by place. */
  up: number | null;
  onTap(at: number): void;
  /** The last one was just won, and falls in. */
  fresh?: boolean;
  /** Can be used now, so it hops once. */
  hop?: number | null;
  /** Its size and place come from here: `--w` how wide, `--x` the first one's left edge, `--y` the top, `--next` from one to the next. */
  style: CSSProperties;
}

/** The special cards you hold, in the bottom left corner and off the bottom of the screen. The part that shows is the button. */
export function Held({ held, up, onTap, fresh = false, hop = null, style }: HeldProps) {
  const root = useRef<HTMLDivElement>(null), seen = new Map<Special, number>();
  useLayoutEffect(() => {
    const el = fresh ? root.current?.querySelector<HTMLElement>('button:last-of-type') : null;
    if (!el) return;
    const r = el.getBoundingClientRect(), dx = innerWidth / 2 - r.left - r.width / 2, dy = innerHeight * 0.49 - r.top - r.height / 2, big = 180 / r.width;
    if (calm()) { S.drop(); return; }
    const down = el.animate([
      { transform: `translate(${dx}px, ${dy}px) rotate(-2deg) scale(${big})`, easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { transform: 'none', offset: 0.6, easing: 'cubic-bezier(.2, .7, .5, 1)' },
      { transform: 'translateY(-16px)', offset: 0.78, easing: 'cubic-bezier(.5, 0, .8, .4)' },
      { transform: 'none' },
    ], { duration: 460 });
    const sound = setTimeout(() => S.drop(), 270);
    return () => { clearTimeout(sound); down.cancel(); };
  }, [fresh]);
  if (!held.length) return null;
  return (
    <div ref={root} className="held" role="group" aria-label={text.sleeve.aloud.held} style={style}>
      {held.map((card, i) => {
        const nth = (seen.get(card) ?? 0) + 1, { name, does } = text.sleeve.cards[card];
        seen.set(card, nth);
        return (
          <button key={`${card} ${nth}`} type="button" data-held={i} data-card={card} data-hop={hop === i || undefined} style={{ '--i': i } as CSSProperties} aria-pressed={up === i} aria-label={text.sleeve.aloud.won(name, does)} onClick={() => onTap(i)}>
            <img src={spriteUrl(`special-${card}`)} alt="" draggable={false} />
          </button>
        );
      })}
    </div>
  );
}
