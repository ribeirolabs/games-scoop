import { useRef } from 'react';
import type { SeatView } from '@scoop/protocol';

/** The latest about each seat, keeping anyone who leaves the table while this screen is up. `key` starts over. */
export function useSeats(seats: SeatView[], key: unknown): SeatView[] {
  const known = useRef<{ key: unknown; seats: SeatView[] }>({ key: undefined, seats: [] });
  if (known.current.key !== key) known.current = { key, seats };
  else {
    known.current.seats = known.current.seats.map((old) => seats.find((s) => s.seat === old.seat) ?? { ...old, connected: false, away: true, returning: false, ready: false });
  }
  return known.current.seats;
}
