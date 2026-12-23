import type { Face } from '@scoop/protocol';
import { onSettings, settings, systemWantsLessMotion } from '../settings.ts';
import { COL, feel } from './feel.ts';
import { faceSprite, loadSprites } from './sprites.ts';

/**
 * One canvas, one scene at a time. The stage owns what every scene shares: time, sizes, sparks, floating labels,
 * shake, freeze, dark and flash. A scene owns everything it draws. Ported from design/feel/page.html.
 */
export interface Scene {
  /** Called once, when the scene goes on. `stage` is ready to use. */
  enter?(stage: Stage): void;
  /** Called when another scene replaces it. Its pending waits are dropped for you. */
  leave?(): void;
  /** Sizes changed. Also called right after `enter`. */
  layout?(): void;
  /** Fixed steps of 1/120 s. */
  step(dt: number): void;
  draw(): void;
  /** True while holding a finger down should run things faster. */
  canHurry?(): boolean;
  /** Points are in stage units. Return true from `down` to keep the pointer. */
  down?(x: number, y: number, e: PointerEvent): boolean | void;
  move?(x: number, y: number, e: PointerEvent): void;
  up?(x: number, y: number, e: PointerEvent): void;
}

export interface Bit { x: number; y: number; vx: number; vy: number; c: string; s: number; l: number; up?: boolean; soft?: boolean }
export interface Pop {
  t: string; x: number; y: number; c: string; s: number;
  /** Seconds left. */
  life: number;
  bg?: string;
  /** Drawn on a small plate. */
  tag?: boolean;
  /** Springs in instead of fading in. */
  pop?: boolean;
  /** Yours to use, to find it again. */
  key?: string;
  age?: number;
}
export interface TextOptions { big?: boolean; align?: CanvasTextAlign; shadow?: string; depth?: number }

export const HURRY = 2.6;
const STEP = 1 / 120;
export const px = (v: number): number => Math.round(v / 2) * 2;
/** Shorter motion that never shakes or flashes, for people who asked their device for it. */
export const still = systemWantsLessMotion;

export class Stage {
  readonly g: CanvasRenderingContext2D;
  /** Size in stage units. The design size is 390 by 560 and up. */
  W = 390;
  H = 600;
  /** Seconds since the stage started. Stops during a freeze. */
  T = 0;
  bits: Bit[] = [];
  pops: Pop[] = [];
  shake = 0;
  freeze = 0;
  dark = 0;
  darkTo = 0;
  flash = 0;

  private scene: Scene | null = null;
  private waits: { t: number; ok: () => void }[] = [];
  private scale = 1;
  private last = 0;
  private hurrying = false;
  private frame = 0;
  private readonly off: (() => void)[] = [];

  constructor(readonly canvas: HTMLCanvasElement, private readonly design = { w: 390, h: 560, max: 1.7 }) {
    this.g = canvas.getContext('2d')!;
  }

  /** Middle of the stage, across. */
  get ox(): number { return this.W / 2; }

  async start(): Promise<void> {
    const fonts = ["148px 'Jacquard 24'", "20px 'Jersey 10'"].map((f) => document.fonts.load(f, 'Scoop!'));
    await Promise.all([loadSprites(), Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 2500))])]);
    this.resize();
    const watcher = new ResizeObserver(() => this.resize());
    watcher.observe(this.canvas);
    const on = <K extends keyof HTMLElementEventMap>(name: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      this.canvas.addEventListener(name, fn);
      this.off.push(() => this.canvas.removeEventListener(name, fn));
    };
    const calm = () => { this.hurrying = false; };
    on('pointerdown', (e) => {
      if (this.scene?.canHurry?.()) this.hurrying = true;
      if (this.scene?.down?.(...this.at(e), e)) {
        e.preventDefault();
        try { this.canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      }
    });
    on('pointermove', (e) => this.scene?.move?.(...this.at(e), e));
    for (const name of ['pointerup', 'pointercancel'] as const) on(name, (e) => { calm(); this.scene?.up?.(...this.at(e), e); });
    addEventListener('blur', calm);
    this.off.push(() => removeEventListener('blur', calm), () => watcher.disconnect(), onSettings(() => this.scene?.layout?.()));
    this.frame = requestAnimationFrame(this.tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.show(null);
    for (const f of this.off.splice(0)) f();
  }

  show(scene: Scene | null): void {
    this.scene?.leave?.();
    this.waits = [];
    this.bits = [];
    this.pops = [];
    this.shake = this.freeze = this.dark = this.darkTo = this.flash = 0;
    this.scene = scene;
    scene?.enter?.(this);
    scene?.layout?.();
  }

  /** Waits in stage time, so it stretches with the feel, stops with a freeze and speeds up with a hold. Never resolves if the scene changes. */
  wait(ms: number): Promise<void> {
    return new Promise((ok) => this.waits.push({ t: this.T + (ms * feel().speed) / 1000, ok }));
  }

  jolt(v: number): void {
    if (!still) this.shake = Math.max(this.shake, v * feel().shake);
  }
  /** `power` is how far they fly. */
  spark(x: number, y: number, count: number, colours: readonly string[], power = 1): void {
    const n = Math.round(count * feel().spark * (still ? 0.3 : 1));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = (60 + Math.random() * 260) * power;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * power, c: colours[i % colours.length]!, s: Math.random() < 0.3 ? 8 : 4, l: 0.5 + Math.random() * 0.7 });
    }
  }
  /** A flash of light. Gentle with less motion, none when the device asks for none. */
  flare(v = 0.32): void {
    this.flash = still ? 0 : settings().lessMotion ? Math.min(v, 0.12) : v;
  }
  hold(ms: number): void {
    if (feel().stop) this.freeze = ms / 1000;
  }

  // ---------- drawing
  box(x: number, y: number, w: number, h: number, c: string): void {
    this.g.fillStyle = c;
    this.g.fillRect(x, y, w, h);
  }
  text(t: string, x: number, y: number, size: number, colour: string, o: TextOptions = {}): void {
    const g = this.g;
    g.font = `${size}px ${o.big ? "'Jacquard 24'" : "'Jersey 10'"}, monospace`;
    g.textAlign = o.align ?? 'center';
    g.textBaseline = 'middle';
    if (o.shadow) { g.fillStyle = o.shadow; g.fillText(t, x, y + (o.depth ?? 3)); }
    g.fillStyle = colour;
    g.fillText(t, x, y);
  }
  /** A portrait with a stepped rim. (x, y) is its top left, `s` is the size of one of its pixels. */
  face(face: Face, x: number, y: number, s: number, rim: string, shocked = false): void {
    this.box(x - 3, y, 24 * s + 6, 28 * s, rim);
    this.box(x, y - 3, 24 * s, 28 * s + 6, rim);
    this.g.drawImage(faceSprite(face, shocked), x, y, 24 * s, 28 * s);
  }
  /** Covers everything, past the edges, so shake never shows a gap. */
  cover(colour: string, alpha = 1): void {
    if (alpha <= 0) return;
    this.g.globalAlpha = alpha;
    this.box(-40, -40, this.W + 80, this.H + 80, colour);
    this.g.globalAlpha = 1;
  }
  /** Draw this between what the dark should hide and what it should not. */
  drawDark(): void {
    if (this.dark > 0.02) this.cover(COL.night, this.dark);
  }
  drawPops(): void {
    const g = this.g, gentle = feel().shake ? 1 : 0.4;
    for (const p of this.pops) {
      const age = p.age ?? 0;
      const k = p.pop ? 1 + Math.exp(-age * 9) * Math.cos(age * 24) * 0.7 * gentle : Math.min(1, age / 0.09);
      g.save();
      g.globalAlpha = Math.min(1, p.life * 4);
      g.translate(p.x, p.y - (p.pop && !p.tag ? (1 - Math.exp(-age * 4)) * 14 : 0));
      g.scale(k, k);
      if (p.tag) {
        g.font = `${p.s}px 'Jersey 10'`;
        const w = g.measureText(p.t).width + 18;
        this.box(-w / 2, -14, w, 28, p.bg ?? COL.night);
      }
      this.text(p.t, 0, 0, p.s, p.c, p.pop && !p.tag ? { shadow: '#0c0812', depth: 4 } : {});
      g.restore();
    }
  }
  /** `up` bits are flames that belong behind the score. The rest go on top of everything. */
  drawBits(up = false): void {
    for (const q of this.bits) if (!!q.up === up) {
      this.g.globalAlpha = Math.min(1, q.l * 4);
      this.box(px(q.x) - q.s / 2, px(q.y) - q.s / 2, q.s, q.s, q.c);
    }
    this.g.globalAlpha = 1;
  }

  // ---------- running
  /** For tests: run without a clock. Awaits between steps so chained waits play out. */
  async advance(ms: number): Promise<void> {
    cancelAnimationFrame(this.frame);
    for (let i = 0; i < Math.max(1, Math.round(ms * 0.12)); i++) {
      this.step(STEP);
      for (let k = 0; k < 3; k++) await undefined;
    }
    this.draw();
  }

  private at(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * this.W, ((e.clientY - r.top) / r.height) * this.H];
  }
  private resize(): void {
    const r = this.canvas.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1);
    if (!r.width || !r.height) return;
    const s = Math.min(r.width / this.design.w, r.height / this.design.h, this.design.max);
    this.W = r.width / s;
    this.H = r.height / s;
    this.scale = s * dpr;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.scene?.layout?.();
  }
  private tick = (now: number): void => {
    let dt = Math.min(0.05, (now - this.last) / 1000 || 0);
    this.last = now;
    const fast = this.hurrying && !!this.scene?.canHurry?.();
    if (fast) dt *= HURRY;
    for (; dt > 0; dt -= STEP) this.step(Math.min(dt, STEP));
    this.draw();
    if (fast) this.drawHurry();
    this.frame = requestAnimationFrame(this.tick);
  };
  private step(dt: number): void {
    if (this.freeze > 0) {
      this.freeze -= dt;
      this.shake *= Math.exp(-3 * dt);
      return;
    }
    this.T += dt;
    this.scene?.step(dt);
    for (const b of this.bits) {
      b.vy += (b.up ? -20 : b.soft ? 90 : 620) * dt;
      b.vx *= Math.exp(-1.6 * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.l -= dt;
    }
    this.bits = this.bits.filter((b) => b.l > 0);
    for (const p of this.pops) { p.life -= dt; p.age = (p.age ?? 0) + dt; }
    this.pops = this.pops.filter((p) => p.life > 0);
    this.shake *= Math.exp(-8 * dt);
    if (this.shake < 0.3) this.shake = 0;
    this.dark += (this.darkTo - this.dark) * Math.min(1, dt * 7);
    this.flash *= Math.exp(-12 * dt);
    const due = this.waits.filter((w) => w.t <= this.T);
    if (due.length) {
      this.waits = this.waits.filter((w) => w.t > this.T);
      for (const w of due) w.ok();
    }
  }
  private draw(): void {
    const g = this.g, a = this.shake ? Math.sin(this.T * 71) * this.shake : 0, b = this.shake ? Math.cos(this.T * 89) * this.shake : 0;
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.imageSmoothingEnabled = true;
    g.translate(a * 0.7, b);
    if (this.shake) {
      g.translate(this.W / 2, this.H / 2);
      g.rotate(a * 0.0011);
      g.translate(-this.W / 2, -this.H / 2);
    }
    this.scene?.draw();
    if (this.flash > 0.01) this.cover(COL.cream, this.flash);
  }
  private drawHurry(): void {
    this.g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    for (const x of [this.W - 46, this.W - 28]) for (let i = 0; i < 4; i++) this.box(x + i * 4, this.H - 40 + i * 4, 4, 32 - i * 8, COL.cream);
  }
}
