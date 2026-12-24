/**
 * How long a finger rests before it means "hold", ms, and how far it may slip, in screen pixels.
 * People press a card, think for up to half a second, then drag it. `full` leaves room for that.
 */
export const HOLD = {
  full: 650,
  /** The ring appears. A tap is usually over by now. */
  show: 200,
  /** Let go later than this, with the ring on screen, and it was a hold given up, not a tap. */
  tap: 350,
  slip: 7,
};

/** One finger that is down and has not moved yet. It ends as a tap, a drag or a hold. */
export class Press {
  private ms = 0;
  private readonly tapFor: number;

  /** `holds`: there is something to hold for here. Without it there is no ring, and a slow tap has more time. */
  constructor(readonly pointer: number, readonly x: number, readonly y: number, private holds: boolean) {
    this.tapFor = holds ? HOLD.tap : HOLD.full;
  }
  /** Counts frames, not the clock on the wall, so a page that hangs never turns a tap into a hold. True once, when the hold is complete. */
  step(dt: number): boolean {
    this.ms += dt * 1000;
    if (!this.holds || this.ms < HOLD.full) return false;
    this.holds = false;
    return true;
  }
  /** No hold any more. It can still become a drag. */
  giveUp(): void {
    this.holds = false;
  }
  slipped(x: number, y: number, pixels: number): boolean {
    return Math.hypot(x - this.x, y - this.y) * pixels > HOLD.slip;
  }
  /** Letting go now is a tap. */
  get isTap(): boolean {
    return this.ms < this.tapFor;
  }
  /** So short that a second finger now is the next tap, not the end of a hold. */
  get isQuick(): boolean {
    return this.ms < HOLD.show;
  }
  /** 0 to 1 while the ring is on screen, otherwise null. */
  get progress(): number | null {
    return this.holds && this.ms >= HOLD.show ? Math.min(1, (this.ms - HOLD.show) / (HOLD.full - HOLD.show)) : null;
  }
}
