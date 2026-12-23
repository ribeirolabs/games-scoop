import type { SeatView, TableView } from '@scoop/protocol';

/**
 * Which screen a table shows. The server moves on when its time is up, but nobody's showdown is cut short:
 * it runs from the numbers already here, until you have watched it or the next deal is out.
 */
export type Shown = 'lobby' | 'arrange' | 'watching' | 'showdown' | 'standings' | 'match-end';

export function screenFor(view: TableView, watched: boolean): Shown {
  switch (view.phase) {
    case 'waiting': return 'lobby';
    case 'arranging': return view.hand && !view.seats.find((s) => s.seat === view.you)?.away ? 'arrange' : 'watching';
    case 'showdown': return view.showdown && !watched ? 'showdown' : 'standings';
    case 'standings': return view.showdown && !watched ? 'showdown' : 'standings';
    case 'finished': return view.showdown && !watched ? 'showdown' : 'match-end';
  }
}

/** Everyone else in turn order after you. */
export function othersAfter(view: TableView): SeatView[] {
  const turn = (s: SeatView) => (s.seat - view.you + 4) % 4;
  return view.seats.filter((s) => s.seat !== view.you).sort((a, b) => turn(a) - turn(b));
}
