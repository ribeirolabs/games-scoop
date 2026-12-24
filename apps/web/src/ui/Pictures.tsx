import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Face } from '@scoop/protocol';
import { RANKS, SUITS, type Card, type Suit } from 'poker-hands';
import { faceUrl, spriteUrl } from '../kit/sprites.ts';
import { useSettings } from '../settings.ts';

/** `size` is how many screen pixels one drawn pixel takes. A face is 24 by 28 of them. */
export function FaceImg({ face, size, gone = false }: { face: Face; size: number; gone?: boolean }) {
  return <img className={gone ? 'face gone' : 'face'} src={faceUrl(face)} width={24 * size} height={28 * size} alt="" draggable={false} />;
}

const useSheet = () => (!useSettings().fourColours && spriteUrl('cards-two')) || spriteUrl('cards');
const crop = (sheet: string | undefined, size: number, x: number, y: number, w: number, h: number): CSSProperties => ({
  width: w * size, height: h * size,
  background: `url(${sheet}) ${-x * size}px ${-y * size}px / ${546 * size}px ${248 * size}px no-repeat`,
});

/** One card, 42 by 62 drawn pixels with its own edge. */
export function CardImg({ card, size = 1 }: { card: Card; size?: number }) {
  return <span className="card" style={crop(useSheet(), size, RANKS.indexOf(card[0] as never) * 42, SUITS.indexOf(card[1] as never) * 62, 42, 62)} />;
}
/** Decoration: a screen reader skips it. */
export function CardRow({ cards, size = 1, gap = 0 }: { cards: readonly Card[]; size?: number; gap?: number }) {
  return <span className="card-row" style={{ gap }} aria-hidden>{cards.map((card) => <CardImg key={card} card={card} size={size} />)}</span>;
}
/** The big symbol from that suit's ace, so it always matches the cards. */
export function SuitImg({ suit }: { suit: Suit }) {
  return <span className="card" style={crop(useSheet(), 2, 12 * 42 + 10, SUITS.indexOf(suit) * 62 + 31, 22, 22)} />;
}

/** How far each row of 8px blocks steps in from the side, from the design's own tables. */
const SHAPES = {
  long: { wood: [24, 20, 17, 15, 13, 12, 11, 10, 8, 8, 7, 6, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1, 1], felt: [22, 18, 16, 14, 12, 11, 9, 8, 7, 6, 6, 5, 4, 4, 3, 3, 2, 2, 1, 1, 1, 1] },
  square: { wood: [16, 12, 10, 9, 7, 6, 5, 4, 4, 3, 2, 2, 1, 1, 1, 1], felt: [14, 11, 9, 7, 6, 5, 4, 3, 3, 2, 2, 1, 1, 1] },
};
function blocks(insets: number[], x: number, y: number, w: number, h: number): string {
  let path = '';
  for (let row = 0; row < h; row++) {
    const inset = insets[Math.min(row, h - 1 - row)] ?? 0;
    if (w > inset * 2) path += `M${x + inset} ${y + row}h${w - inset * 2}v1h${inset * 2 - w}z`;
  }
  return path;
}
/** A card table that fills its parent, on an 8px grid whatever the size. */
export function TableShape({ shape }: { shape: keyof typeof SHAPES }) {
  const box = useRef<SVGSVGElement>(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => setSize({ w: Math.floor(entry!.contentRect.width / 8), h: Math.floor(entry!.contentRect.height / 8) - 2 }));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const { wood, felt } = SHAPES[shape];
  return (
    <svg ref={box} className="table-shape" shapeRendering="crispEdges" aria-hidden>
      {h > 6 && (
        <g transform="scale(8)">
          <path d={blocks(wood, 0, 2, w, h)} fill="#0c0812" />
          <path d={blocks(wood, 0, 1, w, h)} fill="var(--room-rim-low)" />
          <path d={blocks(wood, 0, 0, w, h)} fill="var(--room-rim)" />
          <path d={blocks(felt, 3, 3, w - 6, h - 6)} fill="var(--room-table)" />
        </g>
      )}
    </svg>
  );
}
