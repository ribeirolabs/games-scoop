import type { SeatIndex, SeatView, TablePeek, TableView } from '@scoop/protocol';
import { placedCount } from '@scoop/rules';
import { hostOf, seatAt, type Seat, type Table } from './table.ts';

/** The table as one player may see it. Built field by field, so nothing gets out by accident. */
export function viewFor(t: Table, you: SeatIndex): TableView {
  const hand = seatAt(t, you)?.hand;
  return {
    code: t.code,
    phase: t.phase,
    settings: t.settings,
    round: t.round,
    you,
    host: hostOf(t),
    seats: t.seats.map((s) => seatView(t, s)),
    deadline: t.deadline,
    hand: hand ? { dealt: hand.dealt, spots: hand.spots } : null,
    showdown: t.showdown,
  };
}

function seatView(t: Table, s: Seat): SeatView {
  return {
    seat: s.seat,
    name: s.name,
    face: s.face,
    connected: s.connected,
    heldUntil: s.heldUntil,
    gone: s.gone,
    out: s.out,
    bot: s.bot,
    // The host is always ready to start: they have the button. Nobody waits for the computer.
    ready: s.connected && (s.ready || s.bot || (t.phase === 'waiting' && s.seat === hostOf(t))),
    set: s.hand?.set ?? false,
    placed: s.hand ? placedCount(s.hand.spots) : 0,
    total: s.total,
  };
}

/** What someone with the code may see before sitting down. */
export function peek(t: Table): TablePeek {
  return {
    seats: t.seats.map(({ name, face }) => ({ name, face })),
    open: t.phase === 'waiting' ? Math.max(0, t.settings.seats - t.seats.length) : 0,
    phase: t.phase,
  };
}
