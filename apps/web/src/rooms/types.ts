import type { RoomId } from '../settings.ts';
import type { Tone } from './colour.ts';
import type { Px } from './pixels.ts';

/** What is where, in art pixels, for whoever paints a room. */
export interface Plan {
  /** `tall` is phones and tablets held upright: a strip above the players. `wide` has room around the table. */
  kind: 'wide' | 'tall';
  /** Size of the whole picture. */
  C: number; H: number;
  /** Wide: the table's left, right and top edges, and where the buttons begin. */
  tl: number; tr: number; tt: number; bar: number;
  /** Wide: the middle of the room on the left and on the right of the table. */
  lx: number; rx: number;
  /** Tall: the middle of the one place in the strip that nothing covers. */
  hx: number;
  /** Nobody sits at the sides, so the walls there are in sight. */
  open: boolean;
  /** Playing alone: the board with the score hangs on the left, and right of the table there is no room. */
  alone: boolean;
}
export interface Surface { w: number; h: number; tone: Tone; /** `flat` is a small board, too small for light. */ kind: 'wide' | 'tall' | 'flat' }
type Pen = CanvasRenderingContext2D;

/** How a place is drawn. `t` is in seconds and stands still with less motion. */
export interface Scenery {
  /** Of a table that stands free: `round` with this radius, or `cut` corners. */
  shape: readonly ['round' | 'cut', number];
  /** Its rim, from the outside in: up to this deep, this colour. The surface starts after the last. */
  edge: readonly (readonly [number, string])[];
  /** Between which depths the clock burns. */
  fuse: readonly [number, number];
  /** Under the table: this far down, this colour. */
  side: readonly (readonly [number, string])[];
  /** The same rim where the table fills the screen, from the top down, one art pixel each. */
  rail: readonly string[];
  surface(p: Px, s: Surface): void;
  /** Nails, stitches, corners. `shown` is less than `h` when the table goes on below the screen. */
  trim?(p: Px, at: { w: number; h: number; shown: number; depth(x: number, y: number): number }): void;
  railTrim?(p: Px, w: number): void;
  /** Below this row there are a dozen that a low screen can do without. */
  spare: number;
  wide(p: Px, m: Plan): void;
  tall(p: Px, m: Plan): void;
  /** Seen through the holes that `wide` and `tall` leave. */
  behind?(g: Pen, m: Plan, t: number): void;
  above?(g: Pen, m: Plan, t: number): void;
  /** Something small on the table, 30 by 30, beside the top row. */
  thing(p: Px): void;
}

export interface Room {
  id: RoomId;
  tone: Tone;
  /** Around everything, and what the notch and the edges of the phone get. */
  wall: string;
  /** Under the buttons. */
  front: string;
  /** The tray with your cards. */
  tray: string;
  rim: string;
  rimLow: string;
  /** null for the back room, which the game draws by hand. */
  scenery: Scenery | null;
}
