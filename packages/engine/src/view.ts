import type { SeatIndex, SeatView, TablePeek, TableView } from '@scoop/protocol';
import { placedCount } from '@scoop/rules';
import { factsOf } from './facts.ts';
import { openBoard, openHand } from './open.ts';
import { hostOf, seatAt, type Seat, type Table } from './table.ts';

/** The table as one player may see it. Built field by field, so nothing gets out by accident. */
export function viewFor(t: Table, you: SeatIndex): TableView {
  const me = seatAt(t, you);
  // Someone away is not playing this round any more, even with cards on the table.
  const hand = me?.away ? null : me?.hand;
  return {
    code: t.code,
    phase: t.phase,
    settings: t.settings,
    round: t.round,
    you,
    host: hostOf(t) ?? you,
    seats: t.seats.map((s) => seatView(t, s)),
    deadline: t.deadline,
    ...(t.phase === 'arranging' && t.settings.open && { open: { deal: t.deals ?? 0, dealer: t.dealer!, turn: t.turn ?? null } }),
    hand: hand ? { dealt: hand.dealt, spots: hand.spots, ...(hand.open && { open: openHand(hand.open) }) } : null,
    showdown: t.showdown,
    facts: t.phase === 'finished' ? factsOf(t.seats) : null,
  };
}

function seatView(t: Table, s: Seat): SeatView {
  return {
    seat: s.seat,
    name: s.name,
    face: s.face,
    connected: s.connected,
    heldUntil: s.heldUntil,
    away: s.away,
    returning: s.returning,
    // The host is always ready to start: they have the button.
    ready: s.connected && (s.ready || (t.phase === 'waiting' && s.seat === hostOf(t) && !s.away)),
    set: s.hand?.set ?? false,
    // In open face only what is set for good counts. What they are thinking of is theirs.
    placed: s.hand ? placedCount(s.hand.open && !s.hand.open.fantasy ? s.hand.open.before : s.hand.spots) : 0,
    total: s.total,
    ...(s.hand?.open && { board: openBoard(s.hand.open), fantasy: s.hand.open.fantasy, ...(s.hand.open.gaveUp && { gaveUp: true }) }),
  };
}

/** What someone with the code may see before sitting down. */
export function peek(t: Table): TablePeek {
  const host = t.seats.find((s) => s.seat === hostOf(t));
  return {
    seats: t.seats.map(({ name, face }) => ({ name, face })),
    open: t.phase === 'waiting' ? Math.max(0, t.settings.seats - t.seats.length) : 0,
    phase: t.phase,
    host: host ? { name: host.name, face: host.face } : null,
    settings: t.settings,
  };
}
