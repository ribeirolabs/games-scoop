import { useEffect, useSyncExternalStore } from 'react';
import { SOLO_CLOCK, type Spots } from '@scoop/rules';
import type { SoloProps } from '../contracts.ts';
import { text } from '../text/index.ts';
import { ArrangeScreen } from '../table/ArrangeScreen.tsx';
import { checkClock, clearRun, endRun, moveCards, nextHand, onSolo, openRun, readRun, setHand, useRecords } from './records.ts';
import { ResultScreen } from './ResultScreen.tsx';
import { lengthOf, totalOf } from './run.ts';
import { RunEndScreen } from './RunEndScreen.tsx';

/** A solo run from its first deal to its last. Coming back finds it where it was, clock included. */
export function SoloGame({ mode, onHome, onPointsGuide }: SoloProps) {
  const run = useSyncExternalStore(onSolo, () => readRun(mode));
  const records = useRecords();
  useEffect(() => openRun(mode), [mode]);

  const deal = run?.deal;
  useEffect(() => {
    if (!deal) return;
    const check = () => checkClock(mode);
    // A sleeping phone skips timers, so look again when it wakes. The spare 20 ms keeps a timer that fires early from missing.
    const timer = setTimeout(check, Math.max(0, deal.deadline - Date.now()) + 20);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [mode, deal?.id, deal?.deadline]);

  if (!run) return null;
  if (deal) {
    return (
      <ArrangeScreen
        dealId={deal.id}
        dealt={deal.dealt}
        boards={deal.boards as [Spots] | [Spots, Spots]}
        deadline={deal.deadline}
        clock={SOLO_CLOCK[mode]}
        isSet={false}
        me={{ name: text.common.you, face: 'you', total: totalOf(run) }}
        others={[]}
        heading={text.solo.heading[mode](run.done.length + 1, lengthOf(mode))}
        run={{
          done: run.done.map((d) => d.points),
          of: lengthOf(mode),
          total: totalOf(run),
          bestOne: mode === 'one' ? records.one.bestHand : records.two.bestRound,
          bestRun: mode === 'one' ? records.one.bestRun : null, // not kept for rounds of two
        }}
        onArrange={(boards) => moveCards(mode, deal.id, boards)}
        onSet={(boards) => setHand(mode, deal.id, boards)}
        onPointsGuide={onPointsGuide}
      />
    );
  }
  if (run.over) {
    return (
      <RunEndScreen
        run={run}
        records={records}
        onAgain={() => { clearRun(mode); openRun(mode); }}
        onHome={() => { onHome(); clearRun(mode); }}
      />
    );
  }
  return <ResultScreen key={run.done.length} run={run} records={records} onHome={onHome} onNext={() => (run.done.length >= lengthOf(mode) ? endRun(mode) : nextHand(mode))} />;
}
