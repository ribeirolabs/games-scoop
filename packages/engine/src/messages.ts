import { FACES, NAME_MAX, type ClientMessage, type Face } from '@scoop/protocol';
import { CARDS_BEFORE, CARDS_OPTIONS, isClock, isTurnClock, DEFAULT_SETTINGS, OPEN_WITH_FRIENDS, ROUNDS_OPTIONS, SEATS_OPTIONS, SPOT_COUNT, type Spots, type TableSettings } from '@scoop/rules';
import { isCard } from 'poker-hands';

/** Far more than any real message needs. */
export const MESSAGE_MAX = 2000;

/** Text off the wire to a message with the right shape, or null. Copies only the fields it knows. */
export function readMessage(text: unknown, openWithFriends = OPEN_WITH_FRIENDS): ClientMessage | null {
  if (typeof text !== 'string' || text.length > MESSAGE_MAX) return null;
  let m: unknown;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(m)) return null;
  switch (m.type) {
    case 'hello': {
      if (typeof m.version !== 'number') return null;
      const token = typeof m.token === 'string' ? m.token : null;
      return { type: 'hello', version: m.version, token, name: cleanName(m.name), face: m.face as Face, ...(m.open === true && { open: true }) };
    }
    case 'ready':
      return typeof m.ready === 'boolean' ? { type: 'ready', ready: m.ready } : null;
    case 'settings': {
      const settings = readSettings(m.settings, openWithFriends);
      return settings && { type: 'settings', settings };
    }
    case 'arrange':
    case 'set':
      return isRound(m.round) && isSpots(m.spots) && (m.turn === undefined || isRound(m.turn)) ? { type: m.type, round: m.round, spots: m.spots, ...(m.turn !== undefined && { turn: m.turn }) } : null;
    case 'edit':
    case 'give-up':
      return isRound(m.round) ? { type: m.type, round: m.round } : null;
    case 'next':
      if (!isRound(m.round)) return null;
      if (m.phase === undefined) return { type: 'next', round: m.round };
      return m.phase === 'showdown' || m.phase === 'standings' ? { type: 'next', round: m.round, phase: m.phase } : null;
    case 'ping':
      return typeof m.at === 'number' ? { type: 'ping', at: m.at } : null;
    case 'start':
    case 'back':
    case 'end':
    case 'leave':
      return { type: m.type };
    default:
      return null;
  }
}

/** A client from before the choice of cards does not mention them, and means 13. One from before open face means the closed game. */
export function readSettings(value: unknown, openWithFriends = OPEN_WITH_FRIENDS): TableSettings | null {
  if (!isRecord(value)) return null;
  const { rounds, clock, seats, bonuses, cards = CARDS_BEFORE, open = false, turn = DEFAULT_SETTINGS.turn } = value as unknown as TableSettings;
  const ok = ROUNDS_OPTIONS.includes(rounds) && isClock(clock) && SEATS_OPTIONS.includes(seats) && typeof bonuses === 'boolean' && CARDS_OPTIONS.includes(cards) && typeof open === 'boolean' && (!open || openWithFriends) && isTurnClock(turn);
  return ok ? { rounds, clock, seats, bonuses, cards, open, turn } : null;
}

export const isFace = (value: unknown): value is Face => (FACES as readonly unknown[]).includes(value);

/** No invisible or control characters, one space at a time, cut to length. '' when nothing is left. */
export function cleanName(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/gu, ' ').replace(/\p{C}/gu, '').trim();
  return [...text].slice(0, NAME_MAX).join('').trim();
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isRound = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
const isSpots = (value: unknown): value is Spots => Array.isArray(value) && value.length === SPOT_COUNT && value.every((c) => c === null || isCard(c));
