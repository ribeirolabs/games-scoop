import { CODE_ALPHABET } from '@scoop/protocol';
import { secureRandomInt } from 'poker-hands';

/**
 * A player's code. 12 of 32 characters is 60 bits: with 10,000 players, someone using up the whole free plan on guesses
 * every day finds one in about three million years.
 */
export const PLAYER_CODE_LENGTH = 12;
const GROUP = 4, PATH = '#/player/';

export const newPlayerCode = (): string => Array.from({ length: PLAYER_CODE_LENGTH }, () => CODE_ALPHABET[secureRandomInt(CODE_ALPHABET.length)]).join('');
export const isPlayerCode = (code: unknown): code is string => typeof code === 'string' && code.length === PLAYER_CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c));

/** What someone typed or pasted, as a code or the start of one. Case, spaces and dashes do not matter, and the link works too. */
export function cleanPlayerCode(typed: string): string {
  const at = typed.indexOf(PATH), code = at < 0 ? typed : typed.slice(at + PATH.length);
  return [...code.toUpperCase()].filter((c) => CODE_ALPHABET.includes(c)).join('').slice(0, PLAYER_CODE_LENGTH);
}
/** K7Q2, M9XD, 4HTP */
export const codeGroups = (code: string): string[] => code.match(new RegExp(`.{1,${GROUP}}`, 'g')) ?? [];
export const showCode = (code: string): string => codeGroups(code).join('-');

/** After the #, which browsers never send to a server. */
export const playerPath = (code: string): string => PATH + showCode(code);
/** The code in such an address. '' when it is no good, null when it is another address. */
export function codeFromPath(hash: string): string | null {
  if (!hash.startsWith(PATH)) return null;
  const code = cleanPlayerCode(hash);
  return isPlayerCode(code) ? code : '';
}
