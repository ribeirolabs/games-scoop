import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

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

/** Takes the keyboard when a new screen appears and whatever had it is gone. Otherwise Tab would start from nowhere. */
export function useLanding(when: unknown = null): RefObject<HTMLElement | null> {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!document.activeElement || document.activeElement === document.body) box.current?.focus({ preventScroll: true });
  }, [when]);
  return box;
}

/** An element's size, in CSS pixels. null until it is on screen. */
export function useSize<T extends Element>(): [RefObject<T | null>, { w: number; h: number } | null] {
  const box = useRef<T>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const read = () => setSize((old) => { const { width: w, height: h } = box.current!.getBoundingClientRect(); return old?.w === w && old.h === h ? old : { w, h }; });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  return [box, size];
}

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
