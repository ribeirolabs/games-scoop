import { COL, feel, S, type Scene, type Stage } from '../kit/index.ts';
import { plain } from '../text/index.ts';
import { drawBanner, slam, type Banner } from './banner.ts';

/** The run added up, one hand at a time. The page draws the bars; this draws the big number over `data-total`. */
export class RunEndScene implements Scene {
  private stage!: Stage;
  private total = 0;
  private hop = 0;
  private banner: Banner | null = null;
  private busy = true;
  private rain = false;

  constructor(
    private readonly page: () => HTMLElement | null,
    private readonly points: readonly number[],
    private readonly record: string | null,
    /** How many hands are counted, and where it has got to. */
    private readonly tell: (hands: number, stage: 'reading' | 'record' | 'done') => void,
  ) {}

  enter(stage: Stage): void {
    this.stage = stage;
    void this.play();
  }
  canHurry(): boolean { return this.busy; }

  private async play(): Promise<void> {
    const s = this.stage;
    await s.wait(350);
    for (const [i, p] of this.points.entries()) {
      this.total += p;
      this.hop = p > 0 ? 0.5 + Math.min(1, p / 20) : 0.15;
      if (p > 0) S.tick(i); else S.tie();
      this.tell(i + 1, 'reading');
      await s.wait(this.points.length > 5 ? 170 : 280);
    }
    await s.wait(260);
    this.hop = 1.4;
    S.win(3);
    const { x, y } = this.at();
    s.spark(x, y, 16, [COL.lit, COL.gold, COL.cream]);
    if (this.record) {
      await s.wait(420);
      this.tell(this.points.length, 'record');
      await slam(s, () => s.H * 0.4, (this.banner = { text: this.record, t: -1, gone: 0 }), () => { this.rain = true; });
      this.banner = null;
      S.cat();
      this.tell(this.points.length, 'done');
      await s.wait(1800);
      this.rain = false;
    }
    this.busy = false;
    this.tell(this.points.length, 'done');
  }

  private at(): { x: number; y: number; h: number } {
    const el = this.page()?.querySelector('[data-total]'), s = this.stage;
    if (!el) return { x: s.ox, y: s.H * 0.3, h: 90 };
    const r = el.getBoundingClientRect(), c = s.canvas.getBoundingClientRect(), k = s.W / c.width;
    return { x: (r.left + r.width / 2 - c.left) * k, y: (r.top + r.height / 2 - c.top) * k, h: r.height * k };
  }
  step(dt: number): void {
    this.hop *= Math.exp(-8 * dt);
    if (this.rain && feel().shake && Math.random() < dt * 34) {
      this.stage.bits.push({ x: Math.random() * this.stage.W, y: -6, vx: (Math.random() - 0.5) * 60, vy: 20, c: [COL.lit, COL.gold, COL.cream, COL.red][(Math.random() * 4) | 0]!, s: Math.random() < 0.3 ? 8 : 4, l: 2.2, soft: true });
    }
  }
  draw(): void {
    const s = this.stage, g = s.g, { x, y, h } = this.at(), k = 1 + this.hop * 0.22 * (feel().shake ? 1 : 0.4);
    s.cover(COL.night);
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    s.text(plain(this.total), 0, 0, h, COL.lit, { shadow: COL.dk, depth: 6 });
    g.restore();
    s.drawDark();
    if (this.banner) drawBanner(s, this.banner, s.H * 0.4);
    s.drawBits();
  }
}
