import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { ClientMessage } from '@scoop/protocol';
import { SEAT_HELD_SECONDS } from '@scoop/rules';
import type { Net, TableClient, TableState } from '../contracts.ts';
import type { Player } from './player.ts';

const STARTING: TableState = { link: 'connecting', view: null, clockOffset: 0, error: null };

/** One table for as long as the screen is up. Keeps showing the last view while the signal is away. */
export function useTable(net: Net, code: string, me: Player) {
  const [client, setClient] = useState<TableClient | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    const next = net.joinTable(code, me);
    setClient(next);
    return () => next.close();
    // A new name or face counts from the next table, not in the middle of this one.
  }, [net, code, tries]);

  const listen = useCallback((tell: () => void) => client?.subscribe(tell) ?? (() => {}), [client]);
  const state = useSyncExternalStore(listen, () => client?.state() ?? STARTING);
  const [last, setLast] = useState<TableState>(STARTING);
  if (state.view && state !== last) setLast(state);

  const { view, clockOffset } = state.view ? state : last;
  const away = view !== null && !state.error && state.link !== 'open' && state.link !== 'closed';
  const [awaySince, setAwaySince] = useState<number | null>(null);
  if (away !== (awaySince !== null)) setAwaySince(away ? Date.now() : null);

  return {
    link: state.link, error: state.error, view, clockOffset,
    /** When our own seat stops being held, as far as we can tell. null while connected. */
    heldUntil: awaySince === null ? null : awaySince + SEAT_HELD_SECONDS * 1000,
    send: useCallback((message: ClientMessage) => client?.send(message), [client]),
    /** Drops the old socket and asks for the same seat straight away. */
    retry: useCallback(() => setTries((n) => n + 1), []),
  };
}
