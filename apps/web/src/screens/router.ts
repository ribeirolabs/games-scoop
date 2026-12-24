import { useSyncExternalStore } from 'react';
import { CARDS_OPTIONS, type Cards } from '@scoop/rules';
import { codeFromPath } from '@scoop/player';
import { CODE_ALPHABET, CODE_LENGTH } from '@scoop/protocol';

/** Routes live in the hash, because the site may run from a subfolder. */
export type Route =
  | { name: 'home' | 'new' | 'join' | 'how' | 'points' | 'settings' }
  | { name: 'table'; code: string }
  | { name: 'alone'; mode: 'one' | 'two' | null; /** null when the address does not say. */ cards: Cards | null };

export function parseRoute(hash: string): Route {
  const [name = '', part = '', more] = hash.replace(/^#?\/?/, '').split(/[?&]/)[0]!.split('/');
  switch (name) {
    case 'new': case 'join': case 'how': case 'points': case 'settings': return { name };
    case 't': return { name: 'table', code: part.toUpperCase() };
    case 'alone': return { name, mode: part === 'one' || part === 'two' ? part : null, cards: CARDS_OPTIONS.find((n) => String(n) === more) ?? null };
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
/** Where to go. A player's code is taken out of the address before anything else happens: it is a key. Settings asks about it. */
function address(): string {
  const code = codeFromPath(location.hash);
  if (code === null) return location.hash;
  playerCode = code;
  history.replaceState(null, '', '#/settings');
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
