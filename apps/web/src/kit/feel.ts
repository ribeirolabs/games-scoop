import { settings } from '../settings.ts';

/** The numbers that make the feel, from design/feel/page.html. Change these first. */
export interface Feel {
  /** Spring and damping. */
  k: number;
  d: number;
  tilt: number;
  /** Jump when scoring. */
  hop: number;
  shake: number;
  spark: number;
  /** Freeze on big hits, ms. */
  stop: number;
  /** Stretches every wait. 1 is normal, higher is slower. */
  speed: number;
  fire: number;
}
export const FEELS = {
  calm: { k: 210, d: 25, tilt: 0.5, hop: 10, shake: 0, spark: 0.35, stop: 0, speed: 1.1, fire: 0 },
  punchy: { k: 380, d: 23, tilt: 1, hop: 18, shake: 1, spark: 1, stop: 90, speed: 1, fire: 0.5 },
} satisfies Record<string, Feel>;
export const feel = (): Feel => (settings().lessMotion ? FEELS.calm : FEELS.punchy);

export const COL = {
  night: '#17101f', felt: '#64203a', felt2: '#74294a', feltLit: '#6d2540', wood: '#a35a2a', wood2: '#5a2c1c', cream: '#f6ead0',
  gold: '#f2b63c', lit: '#ffd070', dk: '#a8661f', ink: '#1c1226', red: '#c42f3a', coral: '#ff9a7a', lilac: '#cdb9d8',
  panel: '#2a1f38', panelEdge: '#5b4478', panelShade: '#3a2c4a',
} as const;

export function buzz(pattern: number | number[]): void {
  const s = settings();
  // Before the first touch, browsers refuse and complain about it.
  if (!s.vibration || s.lessMotion || navigator.userActivation?.hasBeenActive === false) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* iPhones ignore it anyway */
  }
}
