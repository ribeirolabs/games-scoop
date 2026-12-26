import { CARDS_OPTIONS, dealtIn, earnsFantasyFrom, hasSpecials, isLegalPlacement, placedCount, planAfter, SLEEVE, SOLO_RUN, SPECIALS, SPOT_COUNT, sureCards, turnNow, turnsOf, withMore, type Move, type Special, type Spots, type Turn } from '@scoop/rules';
import { isCard, type Card } from 'poker-hands';
import { isOpen, OPEN_CARDS, type BoardResult, type Deal, type Done, type Mode, type Run, type Sleeve } from './run.ts';
import type { OpenRun, Save, Solo, Stamped } from './save.ts';

/** The most of each that is kept for one player. 60,000 hands is ten a day for sixteen years. */
export const LIMITS = { hands: 60_000, runs: 24, set: 24, told: 12, records: 48 } as const;
export const fits = ({ hands, runs, sleeves, set, told, solo }: Save): boolean =>
  size(hands) <= LIMITS.hands && size(runs) <= LIMITS.runs && size(sleeves) <= LIMITS.runs && size(set) <= LIMITS.set && size(told) <= LIMITS.told && size(solo.best) <= LIMITS.records && size(solo.last) <= LIMITS.records;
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
  const open = (sleeve: boolean) => (v: unknown): OpenRun | null => {
    const run = isRecord(v) && whole(v.at, latest) ? readRun(v.run) : null;
    return run && !!run.sleeve === sleeve ? { at: (v as unknown as OpenRun).at, run } : null;
  };
  // Not there in what was sent or kept before special cards. One this version cannot read stops nothing else from being saved.
  const runs = table(value.runs, ID, open(false), skip), sleeves = table(value.sleeves ?? {}, ID, open(true), true);
  const told = table(value.told, /^[a-z]{1,20}$/, (v) => (whole(v, 9_999) ? v : null), skip), solo = readSolo(value.solo, latest, skip);
  if (!set || !hands || !runs || !sleeves || !solo || !told || Object.entries({ ...runs, ...sleeves }).some(([id, { run }]) => run.id !== id)) return null;
  return { set, hands, told, solo, runs, sleeves };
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
  const { version, id, mode, cards, done, deal, bestRunBefore, sleeve } = value as unknown as Run;
  if ((version !== 1 && version !== 2) || !isId(id) || !Object.hasOwn(SOLO_RUN, mode) || !CARDS_OPTIONS.includes(cards) || (isOpen(mode) && cards !== OPEN_CARDS) || !Array.isArray(done) || done.length >= SOLO_RUN[mode] || !best(bestRunBefore)) return null;
  const boards = mode === 'two' ? 2 : 1, hands: Done[] = [], special = hasSpecials(mode) ? readSleeve(sleeve) : null;
  if (hasSpecials(mode) && !special) return null;
  if ((version === 2) !== !!special?.marks) return null;
  // One after another: in open face a hand decides how the next one is dealt.
  const planNow = () => (isOpen(mode) ? openPlans(hands).at(-1)! : null), each = (dealt: unknown) => { const plan = planNow(); return plan ? (Array.isArray(dealt) && dealt.length === dealtIn(plan) ? dealt.length : sureCards(plan)) : special && Array.isArray(dealt) && dealt.length === withMore(cards) ? dealt.length : boards * cards; };
  for (const d of done) {
    const plan = planNow(), hand = readDone(d, boards, each(d?.dealt), mode, plan);
    if (!hand || (plan && !gaveUp(hand.boards[0]!) && !isOpenBoard(hand.boards[0]!.spots, hand.dealt, planAfter(plan, hand.moves ?? []), plan.length))) return null;
    hands.push(hand);
  }
  const plan = planNow(), table = deal ? readDeal(deal, boards, each(deal.dealt), plan, !!special) : null;
  if (deal ? !table : deal !== null || !done.length) return null;
  if (special?.win && deal) return null;
  return { version, id, mode, cards, done: hands, deal: table, bestRunBefore, over: false, ...(special && { sleeve: special }) };
}

function readSleeve(value: unknown): Sleeve | null {
  if (!isRecord(value)) return null;
  const { step, held, marks, passed, more, win } = value as unknown as Sleeve, isSpecial = (s: unknown): s is Special => (SPECIALS as readonly unknown[]).includes(s);
  if (!whole(step, POINTS) || !whole(passed, SLEEVES) || typeof more !== 'boolean' || !Array.isArray(held) || held.length > SLEEVES || !held.every(isSpecial)) return null;
  if (marks !== undefined && (!Array.isArray(marks) || !marks.length || marks.length > SLEEVES || !marks.every((m, i) => whole(m, POINTS) && m > (i ? marks[i - 1] : 0)))) return null;
  const own = marks && { marks: [...marks] };
  if (win === null) return { step, held: [...held], ...own, passed, more, win };
  if (!isRecord(win) || !Array.isArray(win.offered) || !win.offered.length || win.offered.length > SLEEVES || !win.offered.every((s) => s === null || isSpecial(s)) || (win.picked !== null && !whole(win.picked, win.offered.length - 1))) return null;
  return { step, held: [...held], ...own, passed, more, win: { offered: [...win.offered], picked: win.picked } };
}
/** The marks and how many are held can be tuned, and an older server should not mind. */
const SLEEVES = 9;
type Extra = Pick<Deal, 'out' | 'double' | 'again' | 'moves'>;
/** What a hand with special cards has more. null when it is not right. */
function readExtra({ out, double, again, moves }: Extra, dealt: readonly Card[], special: boolean, plan: readonly Turn[] | null): Extra | null {
  if (!special) return {};
  if ((double !== undefined && double !== true) || (out !== undefined && (!Array.isArray(out) || !areCards(out, out.length) || out.some((c) => dealt.includes(c)))) || (again !== undefined && !whole(again, POINTS))) return null;
  if (moves !== undefined && !areMoves(moves, plan)) return null;
  return { ...(out && { out: [...out] }), ...(double && { double }), ...(again && { again }), ...(moves && { moves: moves.map(({ card, from, to }) => ({ card, from, to })) }) };
}
/** Only ever to a later turn, and no turn gives more than came with it. */
const areMoves = (moves: unknown, plan: readonly Turn[] | null): moves is Move[] =>
  !!plan && Array.isArray(moves) && moves.length <= SLEEVES && moves.every((m) => isRecord(m) && isCard(m.card) && whole(m.to, plan.length - 1) && whole(m.from, m.to - 1)) && planAfter(plan, moves).every((t) => t.deal >= 0);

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
    const own = dealt.slice(dealtIn(plan, 0, i), dealtIn(plan, 0, i + 1)), { least } = turnNow(plan, i, placed, own), down = own.filter((c) => spots.includes(c)).length;
    placed += down;
    // Hands from before the extra turn made up for early discards by placing every card of a turn. They are as good as ever.
    return down >= least;
  });
}
function isOpenDeal(dealt: readonly Card[], spots: Spots, turn: unknown, plan: readonly Turn[]): turn is number {
  if (!whole(turn, plan.length - 1)) return false;
  const now = dealt.slice(dealtIn(plan, 0, turn), dealtIn(plan, 0, turn + 1));
  const before = spots.map((c) => (c && now.includes(c) ? null : c));
  return now.length > 0 && placedCount(before) < SPOT_COUNT && isOpenBoard(before, dealt, plan, turn);
}
function readDeal(value: unknown, boards: number, cards: number, plan: readonly Turn[] | null, special: boolean): Deal | null {
  if (!isRecord(value)) return null;
  const { id, dealt, boards: placed, turn, hand } = value as unknown as Deal;
  if (!isId(id) || !areCards(dealt, cards) || !areBoards(placed, boards, dealt)) return null;
  const extra = readExtra(value as Partial<Deal>, dealt, special, plan);
  if (!extra || (plan && !isOpenDeal(dealt, placed[0]!, turn, planAfter(plan, extra.moves ?? [])))) return null;
  const deal: Deal = { id, dealt: [...dealt], boards: placed.map((b) => [...b]), ...(plan && { turn: turn! }), ...extra };
  if (hand === undefined) return deal;
  // Only an order. Which cards are in the hand follows from the boards.
  if (!isRecord(hand) || !Array.isArray(hand.cards) || hand.cards.length > cards || !hand.cards.every((c) => dealt.includes(c)) || ![null, 'rank', 'suit'].includes(hand.sort)) return null;
  return { ...deal, hand: { cards: [...hand.cards], sort: hand.sort } };
}
/** Ended by the player before all 13 were down. */
const gaveUp = ({ status, spots }: BoardResult): boolean => status === 'foul' && spots.includes(null);
function readDone(value: unknown, boards: number, cards: number, mode: Mode, plan: readonly Turn[] | null): Done | null {
  if (!isRecord(value)) return null;
  const { id, dealt, boards: played, points, bestBefore } = value as unknown as Done;
  if (!isId(id) || !areCards(dealt, cards) || !Array.isArray(played) || !played.every(isRecord) || !areBoards(played.map((b) => b.spots), boards, dealt) || !best(bestBefore)) return null;
  const results = played.map(({ spots, status, bonuses, points }): BoardResult | null =>
    ['played', 'foul', 'out-of-time'].includes(status) && (status === 'out-of-time' || !spots.includes(null) || (isOpen(mode) && status === 'foul' && points === 0)) && Array.isArray(bonuses) && bonuses.length === 3 && bonuses.every((n) => whole(n, POINTS)) && points === sum(bonuses)
      ? { spots: [...spots], status, bonuses: [bonuses[0], bonuses[1], bonuses[2]], points } : null);
  const extra = readExtra(value as Partial<Done>, dealt, hasSpecials(mode), plan);
  if (results.includes(null) || !extra) return null;
  const paid = sum(results.map((b) => b!.points)), right = extra.double ? (results[0]!.status === 'foul' ? whole(-points, POINTS) : points === paid * SLEEVE.times) : points === paid;
  return right ? { id, dealt: [...dealt], boards: results as BoardResult[], points, bestBefore, ...extra } : null;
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
