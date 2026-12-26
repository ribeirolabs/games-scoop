import { CARDS_OPTIONS, dealtIn, earnsFantasyFrom, isLegalPlacement, SOLO_RUN, SPOT_COUNT, turnNow, turnsOf, type Spots, type Turn } from '@scoop/rules';
import { isCard, type Card } from 'poker-hands';
import { OPEN_CARDS, type BoardResult, type Deal, type Done, type Run } from './run.ts';
import type { OpenRun, Save, Solo, Stamped } from './save.ts';

/** The most of each that is kept for one player. 60,000 hands is ten a day for sixteen years. */
export const LIMITS = { hands: 60_000, runs: 24, set: 24, told: 12, records: 48 } as const;
export const fits = ({ hands, runs, set, told, solo }: Save): boolean =>
  size(hands) <= LIMITS.hands && size(runs) <= LIMITS.runs && size(set) <= LIMITS.set && size(told) <= LIMITS.told && size(solo.best) <= LIMITS.records && size(solo.last) <= LIMITS.records;
const size = (all: object): number => Object.keys(all).length;

/**
 * A Save from outside, or null when any of it is not right. Copies only what it knows, in an order of its own, so two
 * equal copies are written the same. `latest` is the latest stamp to believe. The server takes it whole or not at all. A
 * device uses `skip` to leave out what it does not know, which may come from a newer game: leaving it out deletes nothing.
 */
export function readSave(value: unknown, latest = Infinity, skip = false): Save | null {
  if (!isRecord(value)) return null;
  const set = table(value.set, /^[a-z][a-zA-Z0-9]{0,19}$/, (v) => stamped(v, latest, isValue), skip);
  const hands = table(value.hands, /^[0-9a-z]{8}$/, (v) => (whole(v, 9_999) ? v : null), skip);
  const runs = table(value.runs, ID, (v): OpenRun | null => {
    const run = isRecord(v) && whole(v.at, latest) ? readRun(v.run) : null;
    return run && { at: (v as unknown as OpenRun).at, run };
  }, skip);
  const told = table(value.told, /^[a-z]{1,20}$/, (v) => (whole(v, 9_999) ? v : null), skip), solo = readSolo(value.solo, latest, skip);
  if (!set || !hands || !runs || !solo || !told || Object.entries(runs).some(([id, { run }]) => run.id !== id)) return null;
  return { set, hands, told, solo, runs };
}
function readSolo(value: unknown, latest: number, skip: boolean): Solo | null {
  if (!isRecord(value) || !whole(value.resets, 1_000_000)) return null;
  const name = /^[a-z0-9.]{1,20}$/, best = table(value.best, name, (v) => (whole(v, POINTS) ? v : null), skip), last = table(value.last, name, (v) => stamped(v, latest, (n) => whole(n, POINTS)), skip);
  return best && last && { resets: value.resets, best, last: last as Record<string, Stamped<number>> };
}

const ID = /^[\w-]{1,48}$/;
/** Far above any hand or run. */
const POINTS = 9_999;

/** A run that is still open, with every card accounted for. null for anything else. */
export function readRun(value: unknown): Run | null {
  if (!isRecord(value)) return null;
  const { version, id, mode, cards, done, deal, bestRunBefore } = value as unknown as Run;
  if (version !== 1 || !isId(id) || !Object.hasOwn(SOLO_RUN, mode) || !CARDS_OPTIONS.includes(cards) || (mode === 'open' && cards !== OPEN_CARDS) || !Array.isArray(done) || done.length >= SOLO_RUN[mode] || !best(bestRunBefore)) return null;
  const boards = mode === 'two' ? 2 : 1, hands: Done[] = [];
  // One after another: in open face a hand decides how the next one is dealt.
  const planNow = () => (mode === 'open' ? openPlans(hands).at(-1)! : null), each = () => { const plan = planNow(); return plan ? dealtIn(plan) : boards * cards; };
  for (const d of done) {
    const hand = readDone(d, boards, each(), mode === 'open'), plan = planNow();
    if (!hand || (plan && !gaveUp(hand.boards[0]!) && !isOpenBoard(hand.boards[0]!.spots, hand.dealt, plan, plan.length))) return null;
    hands.push(hand);
  }
  const plan = planNow(), table = deal ? readDeal(deal, boards, each(), plan) : null;
  if (deal ? !table : deal !== null || !done.length) return null;
  return { version, id, mode, cards, done: hands, deal: table, bestRunBefore, over: false };
}

/** How the cards of each hand came, and of the one after them. Fantasyland follows from the hand before. */
export function openPlans(done: readonly Done[]): (readonly Turn[])[] {
  const plans = [turnsOf('pineapple', false)];
  for (const [i, d] of done.entries()) plans.push(turnsOf('pineapple', earnsFantasyFrom(d.boards[0]!.spots, plans[i]!.length === 1)));
  return plans;
}
/** With `turns` turns behind it, a board holds what those may have left, and nothing of the turns to come. */
function isOpenBoard(spots: Spots, dealt: readonly Card[], plan: readonly Turn[], turns: number): boolean {
  const seen = new Set(dealt.slice(0, dealtIn(plan, 0, turns)));
  let placed = 0;
  return spots.every((c) => c === null || seen.has(c)) && plan.slice(0, turns).every((_, i) => {
    const own = dealt.slice(dealtIn(plan, 0, i), dealtIn(plan, 0, i + 1)), { place, least } = turnNow(plan, i, placed, own), down = own.filter((c) => spots.includes(c)).length;
    placed += down;
    return down >= least && down <= place;
  });
}
function isOpenDeal(dealt: readonly Card[], spots: Spots, turn: unknown, plan: readonly Turn[]): turn is number {
  if (!whole(turn, plan.length - 1)) return false;
  const now = dealt.slice(dealtIn(plan, 0, turn), dealtIn(plan, 0, turn + 1));
  return isOpenBoard(spots.map((c) => (c && now.includes(c) ? null : c)), dealt, plan, turn);
}
function readDeal(value: unknown, boards: number, cards: number, plan: readonly Turn[] | null): Deal | null {
  if (!isRecord(value)) return null;
  const { id, dealt, boards: placed, turn, hand } = value as unknown as Deal;
  if (!isId(id) || !areCards(dealt, cards) || !areBoards(placed, boards, dealt) || (plan && !isOpenDeal(dealt, placed[0]!, turn, plan))) return null;
  const deal: Deal = { id, dealt: [...dealt], boards: placed.map((b) => [...b]), ...(plan && { turn: turn! }) };
  if (hand === undefined) return deal;
  // Only an order. Which cards are in the hand follows from the boards.
  if (!isRecord(hand) || !Array.isArray(hand.cards) || hand.cards.length > cards || !hand.cards.every((c) => dealt.includes(c)) || ![null, 'rank', 'suit'].includes(hand.sort)) return null;
  return { ...deal, hand: { cards: [...hand.cards], sort: hand.sort } };
}
/** Ended by the player before all 13 were down. */
const gaveUp = ({ status, spots }: BoardResult): boolean => status === 'foul' && spots.includes(null);
function readDone(value: unknown, boards: number, cards: number, open: boolean): Done | null {
  if (!isRecord(value)) return null;
  const { id, dealt, boards: played, points, bestBefore } = value as unknown as Done;
  if (!isId(id) || !areCards(dealt, cards) || !Array.isArray(played) || !played.every(isRecord) || !areBoards(played.map((b) => b.spots), boards, dealt) || !best(bestBefore)) return null;
  const results = played.map(({ spots, status, bonuses, points }): BoardResult | null =>
    ['played', 'foul', 'out-of-time'].includes(status) && (status === 'out-of-time' || !spots.includes(null) || (open && status === 'foul' && points === 0)) && Array.isArray(bonuses) && bonuses.length === 3 && bonuses.every((n) => whole(n, POINTS)) && points === sum(bonuses)
      ? { spots: [...spots], status, bonuses: [bonuses[0], bonuses[1], bonuses[2]], points } : null);
  if (results.includes(null) || points !== sum(results.map((b) => b!.points))) return null;
  return { id, dealt: [...dealt], boards: results as BoardResult[], points, bestBefore };
}

const areCards = (value: unknown, n: number): value is Card[] => Array.isArray(value) && value.length === n && value.every(isCard) && new Set(value).size === n;
function areBoards(value: unknown, n: number, dealt: Card[]): boolean {
  if (!Array.isArray(value) || value.length !== n || !value.every((b) => Array.isArray(b) && b.length === SPOT_COUNT && isLegalPlacement(b, dealt))) return false;
  const placed = value.flat().filter(Boolean);
  return new Set(placed).size === placed.length;
}
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const whole = (value: unknown, most: number): value is number => Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= most;
const best = (value: unknown): value is number | null => value === null || whole(value, POINTS);
const isId = (value: unknown): value is string => typeof value === 'string' && ID.test(value);
const sum = (all: number[]): number => all.reduce((a, b) => a + b, 0);
/** Short, and no control characters. */
const isValue = (value: unknown): boolean => typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)) || (typeof value === 'string' && value.length <= 40 && !/\p{Cc}/u.test(value));

function stamped(value: unknown, latest: number, ok: (value: unknown) => boolean): Stamped | null {
  return isRecord(value) && whole(value.at, latest) && ok(value.value) ? { at: value.at, value: value.value as Stamped['value'] } : null;
}
function table<T>(value: unknown, name: RegExp, read: (value: unknown) => T | null, skip: boolean): Record<string, T> | null {
  if (!isRecord(value)) return null;
  const all: Record<string, T> = {};
  for (const [key, one] of Object.entries(value)) {
    const got = name.test(key) ? read(one) : null;
    if (got !== null) all[key] = got;
    else if (!skip) return null;
  }
  return all;
}
