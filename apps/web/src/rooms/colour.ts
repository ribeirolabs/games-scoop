/** Colours measured the way people see them. No screen needed, so tests can use it. */
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** 1 to 21, as in WCAG. */
export const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};
function hsl(h: number, s: number, l: number): string {
  const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
/** The colour with this hue and saturation that is exactly as light as `like`. */
export function asLightAs(like: string, h: number, s: number): string {
  const want = luminance(like), off = (c: string) => Math.abs(luminance(c) - want);
  let low = 0, high = 1;
  for (let i = 0; i < 24; i++) { const mid = (low + high) / 2; if (luminance(hsl(h, s, mid)) < want) low = mid; else high = mid; }
  const [a, b] = [hsl(h, s, low), hsl(h, s, high)];
  return off(a) <= off(b) ? a : b;
}

export interface Tone {
  base: string; lit: string;
  spot: string; spotEdge: string;
  /** Where a card being dragged would land. */
  spotOn: string;
  /** Row names and hints on the table. */
  label: string;
  /** Behind "Scoop!". */
  band: string;
}
/** The back room's. Every other table is as light as this one, so no place makes the cards easier to read. */
export const FELT: Tone = { base: '#64203a', lit: '#6d2540', spot: '#561a31', spotEdge: '#7d2c4a', spotOn: '#8a3654', label: '#f0d3d8', band: '#4d1429' };
export function tones(hue: number, saturation: number): Tone {
  const as = (c: string, s = saturation) => asLightAs(c, hue, s);
  return { base: as(FELT.base), lit: as(FELT.lit), spot: as(FELT.spot), spotEdge: as(FELT.spotEdge), spotOn: as(FELT.spotOn), label: as(FELT.label, 0.5), band: as(FELT.band) };
}
