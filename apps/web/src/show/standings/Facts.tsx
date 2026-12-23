import { useLayoutEffect, useRef, useState } from 'react';
import type { Fact, MatchFacts, SeatIndex } from '@scoop/protocol';
import { signed, text } from '../../text/index.ts';
import type { Podium } from './order.ts';
import { factNames } from './words.ts';

/** What stood out in the match. Room is kept for them from the start, so the podium does not jump. */
export function Facts({ facts, rows, you, shown }: { facts: MatchFacts; rows: readonly Podium[]; you: SeatIndex; shown: boolean }) {
  const t = text.standings, all: [string, Fact | null, (n: number) => string][] = [[t.bestRound, facts.bestRound, signed], [t.mostBonus, facts.mostBonus, String], [t.mostFouls, facts.mostFouls, String]];
  return (
    <dl className="st-facts">
      {shown && all.map(([label, fact, say]) => fact && (
        <div key={label}><dt>{label}</dt><dd><Names {...factNames(fact, rows, you)} /> <b>{say(fact.value)}</b></dd></div>
      ))}
    </dl>
  );
}
export const hasFacts = (f: MatchFacts | null): f is MatchFacts => !!f && !!(f.bestRound || f.mostBonus || f.mostFouls);

/** Everyone level, by name if that fits on the line, or how many they are. */
function Names({ names, short }: { names: string; short: string }) {
  const box = useRef<HTMLSpanElement>(null), full = useRef<HTMLSpanElement>(null);
  const [fits, setFits] = useState(true);
  useLayoutEffect(() => {
    const measure = () => setFits(full.current!.offsetWidth <= box.current!.clientWidth + 1);
    const watcher = new ResizeObserver(measure);
    watcher.observe(box.current!);
    watcher.observe(full.current!);
    measure();
    return () => watcher.disconnect();
  }, [names]);
  return (
    <span className="st-names" ref={box}>
      <span className="st-measure" ref={full} aria-hidden="true">{names}</span>
      {fits || names === short ? names : short}
    </span>
  );
}
