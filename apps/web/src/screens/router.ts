import { useEffect, useRef, useSyncExternalStore } from 'react';
import { CARDS_OPTIONS, type Cards } from '@scoop/rules';
import { codeFromPath, type Mode } from '@scoop/player';
import { CODE_ALPHABET, CODE_LENGTH } from '@scoop/protocol';

/** The pages of Settings. A new one also needs a line in `useLines`, in SettingsPage.tsx. */
export const SETTINGS_PAGES = ['you', 'cards', 'place', 'sound'] as const;
export type SettingsPageName = (typeof SETTINGS_PAGES)[number];

/** The parts of How to play. The first has no name in the address. */
export const HOW_PARTS = ['closed', 'open', 'special'] as const;
export type HowPart = (typeof HOW_PARTS)[number];

const MODES: readonly Mode[] = ['one', 'two', 'open', 'sleeve', 'opensleeve'];
/** Routes live in the hash, because the site may run from a subfolder. */
export type Route =
  | { name: 'home' | 'new' | 'join' | 'points' }
  | { name: 'how'; part: HowPart }
  | { name: 'settings'; /** null is the list. */ page: SettingsPageName | null }
  | { name: 'table'; code: string }
  | { name: 'alone'; mode: Mode | null; /** null when the address does not say. */ cards: Cards | null };

export function parseRoute(hash: string): Route {
  const [name = '', part = '', more] = hash.replace(/^#?\/?/, '').split(/[?&]/)[0]!.split('/');
  switch (name) {
    case 'new': case 'join': case 'points': return { name };
    case 'how': return { name, part: HOW_PARTS.find((p) => p === part) ?? 'closed' };
    case 'settings': return { name, page: SETTINGS_PAGES.find((p) => p === part) ?? null };
    case 't': return { name: 'table', code: part.toUpperCase() };
    case 'alone': return { name, mode: MODES.find((m) => m === part) ?? null, cards: CARDS_OPTIONS.find((n) => String(n) === more) ?? null };
    default: return { name: 'home' };
  }
}

/** What someone typed or pasted, down to letters a code can hold. A pasted invite link works too. */
export function cleanCode(typed: string): string {
  const link = /#\/t\/([^/?&]+)/.exec(typed);
  return [...(link?.[1] ?? typed).toUpperCase()].filter((c) => CODE_ALPHABET.includes(c)).join('').slice(0, CODE_LENGTH);
}
export const isCode = (code: string): boolean => code.length === CODE_LENGTH && cleanCode(code) === code;
export const tablePath = (code: string): string => `#/t/${code}`;
export const inviteLink = (code: string): string => location.href.split(/[?#]/)[0] + tablePath(code);

/** Asked before the address moves away from here. It gets the address someone wanted. */
type Guard = (wanted: string) => void;
let guard: Guard | null = null;
/** A player's code from a link, until someone looks at it. '' when the link is no good. */
let playerCode: string | null = null;
let current = typeof location === 'undefined' ? '' : address();
/** Kept with every entry of the browser's history: which address of the game came before it, how many of `useStep` are open, and which. */
interface Entry { from: string | null; step?: number; open?: string }
const entry = (): Entry | null => history.state as Entry | null;
if (typeof history !== 'undefined' && !entry()) history.replaceState({ from: null } satisfies Entry, '');
/** Where to go. A player's code is taken out of the address before anything else happens: it is a key. The page with the player code asks about it. */
function address(): string {
  const code = codeFromPath(location.hash);
  if (code === null) return location.hash;
  playerCode = code;
  history.replaceState(history.state, '', '#/settings/you');
  return location.hash;
}
const listeners = new Set<() => void>();
export function setGuard(next: Guard | null): void {
  guard = next;
}

function moved(): void {
  const linked = playerCode, wanted = address();
  if (wanted === current && playerCode === linked) return;
  if (guard) {
    // Put the address back and ask. The browser's Back button ends up here too.
    location.hash = current;
    return guard(wanted);
  }
  // An entry that has been here before knows already.
  if (!entry()) history.replaceState({ from: current } satisfies Entry, '');
  current = wanted;
  for (const tell of listeners) tell();
}
if (typeof addEventListener === 'function') addEventListener('hashchange', moved);

export function go(path: string): void {
  location.hash = path;
  // Now, not when the event arrives, so nothing is drawn in between.
  moved();
}
const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => { listeners.delete(tell); };
};
export const useLinkedPlayer = (): string | null => useSyncExternalStore(listen, () => playerCode);
export function forgetLinkedPlayer(): void {
  playerCode = null;
  for (const tell of listeners) tell();
}
export const useHash = (): string => useSyncExternalStore(listen, () => current);

/** To another address without a new step for the browser's Back button. */
export function replace(path: string): void {
  history.replaceState(history.state, '', path);
  current = path;
  for (const tell of listeners) tell();
}
/** Makes `path` the step before this one, for whoever came here by a shortcut. */
export function putBefore(path: string): void {
  if (entry()?.from === path) return;
  history.replaceState(history.state, '', path);
  history.pushState({ from: path } satisfies Entry, '', current);
}
/** The Back on the screen, for where it has to do the same as the browser's. */
export function stepBack(): void {
  if (entry()?.from != null) history.back();
  else go('#/');
}

/** What is open over a screen, and closes on the browser's Back before the screen itself goes. */
const steps: (() => void)[] = [];
if (typeof addEventListener === 'function') addEventListener('popstate', () => {
  const left = entry()?.step ?? 0;
  while (steps.length > left) steps.pop()!();
});
/**
 * While this is on screen the browser's Back calls `onBack`, and stays at the same address.
 * `open` is what it is, for `openHere`: a reload, or coming back to it, can then open it again.
 */
export function useStep(onBack: () => void, open?: string): void {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    const close = () => latest.current();
    steps.push(close);
    if ((entry()?.step ?? 0) < steps.length) history.pushState({ from: entry()?.from ?? null, step: steps.length, ...(open && { open }) } satisfies Entry, '');
    return () => {
      const at = steps.indexOf(close);
      if (at < 0) return; // the browser's Back closed it
      steps.splice(at);
      // Once, after everything that closes together has closed.
      queueMicrotask(() => { const extra = (entry()?.step ?? 0) - steps.length; if (extra > 0) history.go(-extra); });
    };
  }, []);
}
/** What was open over this screen when the browser was last at this step. */
export const openHere = (): string | null => entry()?.open ?? null;
/** The address before this one in the game. */
export const cameFrom = (): string | null => entry()?.from ?? null;
/** To another address from something that is open. It takes its step, so Back from there is the screen under it. */
export function goFromStep(path: string): void {
  if (!entry()?.step) return go(path);
  history.replaceState({ from: current } satisfies Entry, '', path);
  current = path;
  for (const tell of listeners) tell();
}
