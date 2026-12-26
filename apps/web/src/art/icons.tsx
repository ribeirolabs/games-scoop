/**
 * Pixel icons as React components. The drawings are in bitmaps.ts.
 *
 *   Back, Forward       arrows (5 x 7)
 *   Close, Check        (7 x 7, 9 x 6)
 *   Note                sound (9 x 9)
 *   Menu                three lines (8 x 7)
 *   Home                a house, the way to the menu (9 x 9)
 *   Suits, SuitsTwo     sort by suit, in four colours or two (16 x 13)
 *   AceToTwo            sort by rank (17 x 5)
 *   Reset               the table is emptied (11 x 11)
 *   Plus, Minus         an open seat, more and less (8 x 8)
 *   Copy, Share         the invite link, a result (9 x 10)
 *   Hourglass           the clock (9 x 10)
 *   Spade, Heart, Club, Diamond            suits (11 x 11, Heart 11 x 10)
 *   SpadeSmall, HeartSmall, ClubSmall, DiamondSmall   the same at 7 x 7
 *   Crown               the leader (9 x 5)
 *   Coin, Chip, Chips   points (12 x 13, 12 x 6, 12 x 14)
 *   Signal, SignalLost  both 17 wide and lined up, so one can replace the other
 *   Sparkle, SparkleSmall                  beside big numbers (5 x 5, 3 x 3)
 *   Stamp               the red 十三 (16 x 30)
 *   Foul                the FOUL stamp (33 x 13)
 *   Glass, Mug, Cat, LampSmall             props
 *
 * <Hourglass pixel={3} /> is 27 x 30: `pixel` is how many CSS pixels one drawn pixel takes. Whole numbers only.
 * `colour` replaces the main colour. Hidden from screen readers unless it has a `label`.
 */
import type { CSSProperties } from 'react';
import { BITMAPS, eachRun, type Bitmap, type BitmapName } from './bitmaps.ts';

export interface IconProps {
  pixel?: number;
  colour?: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
}

function icon(name: BitmapName, usual = 4) {
  const bitmap: Bitmap = BITMAPS[name], w = bitmap.rows[0]!.length, h = bitmap.rows.length;
  const paths = new Map<string, string>();
  eachRun(bitmap, (x, y, n, colour) => paths.set(colour, `${paths.get(colour) ?? ''}M${x} ${y}h${n}v1h-${n}z`));
  const main = bitmap.ink['#'];
  const Icon = ({ pixel = usual, colour, label, className, style }: IconProps) => (
    <svg
      width={w * pixel} height={h * pixel} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges"
      className={className} style={{ display: 'block', flex: 'none', ...style }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {[...paths].map(([c, d]) => <path key={c} d={d} fill={c === main ? (colour ?? c) : c} />)}
    </svg>
  );
  Icon.displayName = name;
  return Icon;
}

export const Back = icon('back');
export const Forward = icon('forward');
export const Close = icon('close', 3);
export const Reset = icon('reset', 2);
export const Menu = icon('menu', 3);
export const Home = icon('home', 3);
export const Suits = icon('suits', 2);
export const SuitsTwo = icon('suitsTwo', 2);
export const AceToTwo = icon('aceToTwo', 3);
export const Note = icon('note');
export const Check = icon('check', 3);
export const Plus = icon('plus');
export const Minus = icon('minus');
export const Copy = icon('copy', 2);
export const Share = icon('share', 2);
export const Hourglass = icon('hourglass', 3);
export const Spade = icon('spade');
export const Heart = icon('heart');
export const Club = icon('club');
export const Diamond = icon('diamond');
export const SpadeSmall = icon('spadeSmall', 2);
export const HeartSmall = icon('heartSmall', 2);
export const ClubSmall = icon('clubSmall', 2);
export const DiamondSmall = icon('diamondSmall', 2);
export const Crown = icon('crown');
export const Coin = icon('coin');
export const Chip = icon('chip');
export const Chips = icon('chips');
export const Signal = icon('signal', 3);
export const SignalLost = icon('signalLost', 3);
export const Sparkle = icon('sparkle');
export const SparkleSmall = icon('sparkleSmall');
export const Stamp = icon('stamp');
export const Foul = icon('foul');
export const Glass = icon('glass');
export const Mug = icon('mug');
export const Cat = icon('cat');
export const LampSmall = icon('lampSmall');
