import { useEffect, useMemo, useRef, useState } from 'react';
import { rankOf, suitOf, valueOf, type Card } from 'poker-hands';
import { ROW_INDEXES, rowsFromSpots, streakPays } from '@scoop/rules';
import { StageView } from '../kit/index.ts';
import { handName, signed, text } from '../text/index.ts';
import { BoardScene, type Progress } from './BoardScene.ts';
import { averageOf, beats, bestOf, cleanHands, gaveUp, inFantasy, isLast, lengthOf, paidOf, streakOf, totalOf, unitOf, type BoardResult, type Done, type Records, type Run } from './run.ts';
import { soloEarned } from '../xp/xp.ts';
import { XpLine } from '../xp/XpLine.tsx';
import { ShareButton } from '../share/ShareButton.tsx';
import { sharedHand } from '../share/words.ts';
import { RunBars } from './RunBars.tsx';
import type { Best } from './best.ts';
import { useBest } from './useBest.ts';
import './solo.css';

const t = text.solo;

export interface ResultProps {
  run: Run;
  records: Records;
  onNext(): void;
  onHome(): void;
  /** For showing a state on its own. Worked out from the cards when left out. */
  best?: Pick<Best, 'points' | 'exact'>;
}

/** One hand (or round) after it ends: what it was, what it paid, and where the run stands. */
export function ResultScreen({ run, records, onNext, onHome, best: given }: ResultProps) {
  const { mode } = run, unit = unitOf(mode), hand = run.done.at(-1)!;
  const page = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const record = beats(hand.points, hand.bestBefore);

  const [progress, setProgress] = useState<Progress>({ rows: 0, stage: 'reading' });
  const scene = useMemo(() => new BoardScene(() => page.current, hand.boards, record ? t.newBest[unit] : null, setProgress), [hand.id]);
  const done = progress.stage === 'done';

  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  const { heading, line, pays } = words(run, hand, record), best = bestOf(mode, records);
  return (
    <main className={`solo result ${unit}${mode === 'open' ? ' open' : ''} ${progress.stage}`}>
      <StageView scene={scene} label={t.boardAfter} />
      <div className="page" ref={page}>
        <header>
          <h1 ref={title} tabIndex={-1}>{done ? heading : t.heading[unit](run.done.length, lengthOf(mode))}</h1>
          <p className={done && pays ? 'pays' : ''}>{done ? line : '\u00a0'}</p>
          <button className="btn quiet home" onClick={onHome}>{t.home}</button>
        </header>
        <p className="sr" role="status">{done ? `${heading}. ${line}` : ''}</p>

        <div className="boards">
          {hand.boards.map((b, i) => <Board key={i} index={i} label={hand.boards.length > 1 ? t.hand(i + 1) : t.yours} board={b} shown={progress.rows - i * 3} />)}
        </div>

        {unit === 'one' && <Numbers run={run} records={records} fresh={record && done} />}
        <RunBars mode={mode} points={paidOf(run)} counted={done || progress.rows >= hand.boards.length * 3 ? run.done.length : run.done.length - 1} latest={run.done.length - 1}>
          <span className="quiet-text">{t.runAfter[unit](run.done.length)}</span>
          <b>{totalOf(run)}</b>
          <span className="quiet-text">{unit === 'one' ? best.run !== null && t.bestRunIs(best.run) : records.two.bestRound !== null && t.bestRoundIs(records.two.bestRound)}</span>
        </RunBars>

        <XpLine earned={[soloEarned(hand)]} shown={done} />
        {/* In open face nobody knew the cards to come, so what they could have made says nothing. */}
        {mode === 'open' ? <Fantasyland shown={done && inFantasy(run)} /> : <Most hand={hand} given={given} shown={done} />}
        {done && !gaveUp(hand.boards[0]!) && <ShareButton what={sharedHand(mode, hand)} className="btn share" />}
        <button className="btn gold next" onClick={onNext}>{isLast(run) ? t.seeRun : t.next[unit]}</button>
      </div>
    </main>
  );
}

/** The most these cards could have paid. Only the number: how is for the player to work out. Its place is there before it is. */
function Most({ hand: { dealt, boards, points }, given, shown }: { hand: Done; given: ResultProps['best']; shown: boolean }) {
  const found = useBest(dealt, boards.length), best = given ?? found;
  const known = typeof best === 'object' ? best : null, says = !known ? (best === 'failed' ? '–' : '…') : `${known.points}${known.exact ? '' : '+'}`;
  return (
    <div className={`most${shown ? '' : ' waits'}`}>
      <p aria-hidden="true"><span>{t.most}</span><b className={known?.exact && known.points === points ? 'pays' : ''}>{says}</b></p>
      <p className="sr" role="status">{shown && known ? t.mostAloud(known.points, known.exact) : ''}</p>
    </div>
  );
}

/** Where the most possible is in the other games. Its place is there when there is nothing to say. */
function Fantasyland({ shown }: { shown: boolean }) {
  return (
    <div className={`most fantasy${shown ? '' : ' waits'}`}>
      <p aria-hidden="true"><span>{text.open.next}</span><b className="pays">{text.open.fantasyland}</b></p>
      <p className="sr" role="status">{shown ? text.open.nextAloud : ''}</p>
    </div>
  );
}

function Board({ index, label, board, shown }: { index: number; label: string; board: BoardResult; shown: number }) {
  const rows = rowsFromSpots(board.spots), read = shown >= 3;
  const why = board.status === 'foul' ? t.foul : board.status === 'out-of-time' ? t.timeUp : null;
  return (
    <section className="board" data-felt={index} aria-label={`${label}: ${read ? why ?? t.points(board.points) : ''}`}>
      <div className="tally" aria-hidden="true">
        <span>{label}</span>
        <b className={board.points ? 'pays' : ''}>{read ? board.points : ''}</b>
      </div>
      {ROW_INDEXES.map((r) => {
        const cards = rows?.[r], bonus = board.bonuses[r];
        return (
          <div className="row" key={r}>
            <div className="spots" data-row={`${index}-${r}`} />
            {cards && <p className="sr">{shown > r ? t.row(text.cards.rows[r]!, handName(cards), bonus, cards.map(cardName).join(', ')) : ''}</p>}
            <div className={`name ${shown > r ? 'in' : ''} ${bonus ? 'pays' : ''}`} aria-hidden="true">
              <span>{text.cards.rows[r]}</span>
              {cards && <span className="hand">{handName(cards)}</span>}
              {!why && <b>{bonus ? signed(bonus) : '+0'}</b>}
              {why && r === 1 && <b className="bad">{why}</b>}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function Numbers({ run, records, fresh }: { run: Run; records: Records; fresh: boolean }) {
  const average = averageOf(run), best = bestOf(run.mode, records);
  return (
    <dl className="numbers" aria-label={t.records}>
      <div><dt>{t.bestHand}</dt><dd className={fresh ? 'pays' : ''}>{best.hand ?? '–'}</dd></div>
      <div><dt>{t.bestRun}</dt><dd>{best.run ?? '–'}</dd></div>
      <div><dt>{t.average.one}</dt><dd>{oneDecimal(average)}</dd></div>
      <div><dt>{t.clean.one}</dt><dd>{t.outOf(cleanHands(run), run.done.length)}</dd></div>
    </dl>
  );
}

export const oneDecimal = (n: number): string => String(Math.round(n * 10) / 10);

function words(run: Run, hand: Done, record: boolean): { heading: string; line: string; pays?: boolean } {
  const unit = unitOf(run.mode), clean = hand.boards.filter((b) => b.status === 'played').length;
  // What the streak pays is in the run and not in the hand, so it is said whatever else there is to say.
  const streak = streakOf(run), more = streakPays(streak);
  if (more) return { heading: record ? t.newBest[unit] : t.points(hand.points), line: text.open.streakPays(streak, more), pays: true };
  if (record) return { heading: t.newBest[unit], line: t.beatBy(hand.points, hand.points - hand.bestBefore!) };
  if (!clean) {
    if (streakOf({ ...run, done: run.done.slice(0, -1) }) > 1) return { heading: t.foul, line: gaveUp(hand.boards[0]!) ? text.open.gaveUpStreak : text.open.foulStreak };
    const late = hand.boards.some((b) => b.status === 'out-of-time');
    return { heading: late ? t.timeUp : t.foul, line: late ? t.timeWhy : gaveUp(hand.boards[0]!) ? text.open.gaveUpWhy : t.foulWhy };
  }
  const heading = t.points(hand.points);
  if (!hand.points) return { heading, line: clean === hand.boards.length ? t.nothing : t.foulWhy };
  return { heading, line: hand.bestBefore === null ? t.first : t.toBeat(hand.bestBefore) };
}
const cardName = (c: Card) => t.card(text.cards.rank[valueOf(c)] ?? (rankOf(c) === 'T' ? '10' : rankOf(c)), t.suits[suitOf(c)]);
