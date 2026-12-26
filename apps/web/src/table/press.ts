/** How long a finger may rest and still have tapped, ms, and how far it may slip, in screen pixels. */
export const PRESS = {
  /** A second finger this soon is simply the next tap. */
  quick: 200,
  /** On the table, once cards lie there. A tap can move them, so a finger that rested on one and lets go does nothing. */
  tap: 350,
  /** Anywhere else. */
  slow: 650,
  slip: 7,
};

/** One finger that is down and has not moved yet. It ends as a tap, a drag or nothing. */
export class Press {
  private ms = 0;
  private readonly tapFor: number;

  constructor(readonly pointer: number, readonly x: number, readonly y: number, careful: boolean) {
    this.tapFor = careful ? PRESS.tap : PRESS.slow;
  }
  /** Counts frames, not the clock on the wall, so a page that hangs never makes a tap too long. */
  step(dt: number): void {
    this.ms += dt * 1000;
  }
  slipped(x: number, y: number, pixels: number): boolean {
    return Math.hypot(x - this.x, y - this.y) * pixels > PRESS.slip;
  }
  /** Letting go now is a tap. */
  get isTap(): boolean {
    return this.ms < this.tapFor;
  }
  /** So short that a second finger now is the next tap. */
  get isQuick(): boolean {
    return this.ms < PRESS.quick;
  }
}
