/** Where things go on the home screen. Kept apart from the drawing so the menus can ask where there is room. */

export interface HomeSpace {
  /** `wide` has the menu on the left of the scene. `tall` has the title above it and the menu below. */
  shape: 'wide' | 'tall';
  /** Free for the title and the menu, in CSS pixels from the top left. The same box when wide. */
  title: { x: number; y: number; w: number; h: number };
  menu: { x: number; y: number; w: number; h: number };
}

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** An upright screen at least this wide, in CSS pixels, is a tablet. */
export const TABLET = 560;

/** Lamp to table: 1280 x 800 when wide, 390 x 844 when tall, as in the design. */
export function homeSpace(w: number, h: number): HomeSpace & { scale: number; cx: number } {
  if (w > h * 1.05) {
    const scale = Math.min(w / 1280, h / 800), cx = w * (904 / 1280);
    const free = { x: 0, y: 0, w: cx - 424 * scale, h: h - 248 * scale };
    return { shape: 'wide', title: free, menu: free, scale, cx };
  }
  const top = Math.min(h * (160 / 844), 240), foot = clamp(h * (264 / 844), 236, 340);
  // On a tablet it stays a bit smaller, which leaves room for the cat and the mug beside the cards.
  const scale = Math.min(w / 390, (h - top - foot) / 420, w < TABLET ? 9 : w / 610);
  return { shape: 'tall', title: { x: 0, y: 0, w, h: top }, menu: { x: 0, y: h - foot, w, h: foot }, scale, cx: w / 2 };
}
