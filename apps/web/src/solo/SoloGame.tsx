import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { hasSpecials, marksFor, withMore, type Spots } from '@scoop/rules';
import type { SoloProps, TableSleeve } from '../contracts.ts';
import { sideOf, useHeldSize } from '../sleeve/Held.tsx';
import { WinScreen } from '../sleeve/WinScreen.tsx';
import { text } from '../text/index.ts';
import { ArrangeScreen } from '../table/ArrangeScreen.tsx';
import { againWith, clearRun, endRun, giveUpHand, keepSpecial, moveCards, moveHand, nextHand, onSolo, openRun, pickSpecial, playOpenSpecial, playSpecial, readRun, setHand, setTurn, swapCards, useRecords } from './records.ts';
import { ResultScreen } from './ResultScreen.tsx';
import { bestOf, inFantasy, isOpen, lengthOf, openTurn, paidOf, streakOf, totalOf, unitOf } from './run.ts';
import { RunEndScreen } from './RunEndScreen.tsx';
import { lastTurnOf, leftOutOf, pickedOf, tableId, useOf } from './sleeve.ts';

/** How the table comes back after winning a special card: whether one falls into the corner. null when it was not away. */
type Won = { fresh: boolean } | null;

/** A solo run from its first deal to its last. Coming back finds it where it was, however long that took. */
export function SoloGame({ mode, cards, onHome, onMenu }: SoloProps) {
  const game = useMemo(() => ({ mode, cards }), [mode, cards]);
  const run = useSyncExternalStore(onSolo, () => readRun(game));
  const records = useRecords(cards), size = useHeldSize();
  const [won, setWon] = useState<Won>(null), [third, setThird] = useState(false), winning = useRef<{ burst(x: number, y: number): void }>(null);
  useEffect(() => openRun(game), [game]);

  if (!run) return null;
  const { deal, sleeve } = run, win = sleeve?.win, total = totalOf(run), marks = hasSpecials(mode) ? marksFor(mode, cards) : [];
  if (deal || win) {
    const open = openTurn(run), best = bestOf(mode, records), fixed = open?.before.filter((c) => c !== null) ?? [];
    const special: TableSleeve | undefined = sleeve && {
      runId: run.id, marks, before: total - (paidOf(run).at(-1) ?? 0),
      held: win && third ? [] : sleeve.held.map((card) => ({ card, use: useOf(run, card) })),
      fresh: !win && !!won?.fresh, dusk: !win && !!won, double: !!deal?.double,
      between: win ? (isOpen(mode) ? (inFantasy(run) ? 14 : 5) : sleeve.more ? withMore(cards) : cards) : undefined,
      onMark: (x, y) => winning.current?.burst(x, y),
      onSwap: (at, picked) => swapCards(game, deal!.id, at, picked),
      onPlay: (at) => playSpecial(game, deal!.id, at),
      open: open ? { leftOut: leftOutOf(run), lastTurn: lastTurnOf(run), onPlay: (at, picked) => playOpenSpecial(game, deal!.id, at, picked) } : undefined,
    };
    // Between two hands the same table waits, without cards, under what is won.
    return (
      <>
        <ArrangeScreen
          dealId={deal ? tableId(run) : `${run.id} won ${sleeve!.passed}`}
          dealt={!deal ? [] : open ? [...fixed, ...open.now] : deal.dealt}
          open={open ? { turn: open.turn, turns: open.turns, place: open.place, least: open.least, fixed, fantasy: inFantasy(run) } : undefined}
          boards={(deal?.boards ?? [Array(13).fill(null)]) as [Spots] | [Spots, Spots]}
          hand={deal?.hand}
          deadline={null}
          isSet={!deal}
          me={{ name: text.common.you, face: 'you', total }}
          others={[]}
          heading={text.solo.heading[unitOf(mode)](run.done.length + 1, lengthOf(mode))}
          short={{ heading: text.solo.headingShort[unitOf(mode)](run.done.length + 1, lengthOf(mode)), longest: text.solo.headingShort[unitOf(mode)](lengthOf(mode), lengthOf(mode)).length }}
          run={{
            done: paidOf(run),
            of: lengthOf(mode),
            total,
            bestOne: best.hand,
            bestRun: best.run,
            streak: streakOf(run),
          }}
          sleeve={special}
          barFrom={sleeve && sideOf(sleeve.held.length, size)}
          onArrange={(boards) => { if (deal) moveCards(game, deal.id, boards); }}
          onHand={(hand) => { if (deal) moveHand(game, deal.id, hand); }}
          onSet={(boards) => { if (deal) (open && !open.last ? setTurn(game, deal.id, boards[0]!) : setHand(game, deal.id, boards)); }}
          onMenu={onMenu}
          onGiveUp={deal && open && !inFantasy(run) ? () => giveUpHand(game, deal.id) : undefined}
        />
        {win && (
          <WinScreen
            key={sleeve!.passed} ref={winning}
            win={{ mark: marks[sleeve!.passed - 1] ?? total, offered: win.offered, picked: win.picked, held: sleeve!.held }}
            begun={!!won}
            onPick={(at) => pickSpecial(game, at)}
            onThird={() => setThird(true)}
            onKeep={(away) => {
              setThird(false);
              setWon({ fresh: pickedOf(readRun(game)!.sleeve!) !== null && away !== sleeve!.held.length });
              keepSpecial(game, away);
            }}
          />
        )}
      </>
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
  return (
    <ResultScreen
      key={run.done.length} run={run} records={records} onHome={onHome}
      onNext={() => { setWon(null); if (run.done.length >= lengthOf(mode)) endRun(game); else nextHand(game); }}
      onAgain={(at) => { setWon(null); againWith(game, at); }}
    />
  );
}
