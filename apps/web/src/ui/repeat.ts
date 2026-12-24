/** Press and hold on a button, ms: how long before it goes on by itself, and how often then. */
export const REPEAT = { after: 450, every: 110 };

/** A tap does its thing on the click, so a finger that turns out to be scrolling does nothing. A hold does it again and again until told to stop. */
export class Repeat {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private held = false;

  /** `again` answers false when there is no point in going on. */
  start(again: () => boolean): void {
    this.stop();
    this.held = false;
    const run = () => {
      this.held = true;
      if (again()) this.timer = setTimeout(run, REPEAT.every);
    };
    this.timer = setTimeout(run, REPEAT.after);
  }
  stop = (): void => clearTimeout(this.timer);
  /** Is this click a press of its own, and not the end of a hold? `detail` is 0 when it came from a keyboard or a screen reader. */
  isTap(detail: number): boolean {
    this.stop();
    return detail === 0 || !this.held;
  }
}
