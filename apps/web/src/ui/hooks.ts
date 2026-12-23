import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

export function useMedia(query: string): boolean {
  const listen = useCallback((tell: () => void) => {
    const list = matchMedia(query);
    list.addEventListener('change', tell);
    return () => list.removeEventListener('change', tell);
  }, [query]);
  return useSyncExternalStore(listen, () => matchMedia(query).matches);
}
/** Below this, screens stack. Keep in step with ui.css. */
export const useWide = (): boolean => useMedia('(min-width: 900px)');
export const usePhone = (): boolean => useMedia('(max-width: 599px)');

/** Whole seconds until a time on this device's clock, never below 0. */
export function useSecondsLeft(until: number | null): number {
  const left = () => (until === null ? 0 : Math.max(0, Math.ceil((until - Date.now()) / 1000)));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    setSeconds(left());
    if (until === null) return;
    const timer = setInterval(() => setSeconds(left()), 200);
    return () => clearInterval(timer);
  }, [until]);
  return seconds;
}

/** 90 to 1:30 */
export const clockText = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
