import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Spots } from '@scoop/rules';
import type { SoloProps } from '../contracts.ts';
import { text } from '../text/index.ts';
import { ArrangeScreen } from '../table/ArrangeScreen.tsx';
import { clearRun, endRun, moveCards, moveHand, nextHand, onSolo, openRun, readRun, setHand, setTurn, useRecords } from './records.ts';
import { ResultScreen } from './ResultScreen.tsx';
import { bestOf, inFantasy, lengthOf, openTurn, paidOf, streakOf, totalOf, unitOf } from './run.ts';
import { RunEndScreen } from './RunEndScreen.tsx';

/** A solo run from its first deal to its last. Coming back finds it where it was, however long that took. */
export function SoloGame({ mode, cards, onHome, onMenu }: SoloProps) {
  const game = useMemo(() => ({ mode, cards }), [mode, cards]);
  const run = useSyncExternalStore(onSolo, () => readRun(game));
  const records = useRecords(cards);
  useEffect(() => openRun(game), [game]);

  if (!run) return null;
  const { deal } = run;
  if (deal) {
    const open = openTurn(run), best = bestOf(mode, records), fixed = open?.before.filter((c) => c !== null) ?? [];
    return (
      <ArrangeScreen
        dealId={deal.id}
        dealt={open ? [...fixed, ...open.now] : deal.dealt}
        open={open ? { turn: open.turn, turns: open.turns, place: open.place, least: open.least, fixed, fantasy: inFantasy(run) } : undefined}
        boards={deal.boards as [Spots] | [Spots, Spots]}
        hand={deal.hand}
        deadline={null}
        isSet={false}
        me={{ name: text.common.you, face: 'you', total: totalOf(run) }}
        others={[]}
        heading={text.solo.heading[unitOf(mode)](run.done.length + 1, lengthOf(mode))}
        short={{ heading: text.solo.headingShort[unitOf(mode)](run.done.length + 1, lengthOf(mode)), longest: text.solo.headingShort[unitOf(mode)](lengthOf(mode), lengthOf(mode)).length }}
        run={{
          done: paidOf(run),
          of: lengthOf(mode),
          total: totalOf(run),
          bestOne: best.hand,
          bestRun: best.run,
          streak: streakOf(run),
        }}
        onArrange={(boards) => moveCards(game, deal.id, boards)}
        onHand={(hand) => moveHand(game, deal.id, hand)}
        onSet={(boards) => (open && !open.last ? setTurn(game, deal.id, boards[0]!) : setHand(game, deal.id, boards))}
        onMenu={onMenu}
      />
    );
  }
  if (run.over) {
    return (
      <RunEndScreen
        run={run}
        records={records}
        onAgain={() => { clearRun(game); openRun(game); }}
        onHome={() => { onHome(); clearRun(game); }}
      />
    );
  }
  return <ResultScreen key={run.done.length} run={run} records={records} onHome={onHome} onNext={() => (run.done.length >= lengthOf(mode) ? endRun(game) : nextHand(game))} />;
}
