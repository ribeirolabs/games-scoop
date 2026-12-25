import { useEffect, useMemo, useRef, useState } from 'react';
import { rankOf, suitOf, valueOf, type Card } from 'poker-hands';
import { ROW_INDEXES, rowBonuses, rowsFromSpots, type Rows } from '@scoop/rules';
import { StageView } from '../kit/index.ts';
import { handName, signed, text } from '../text/index.ts';
import { BoardScene, type Place, type Progress } from './BoardScene.ts';
import { averageOf, beats, cleanHands, isLast, lengthOf, totalOf, type BoardResult, type Done, type Records, type Run } from './run.ts';
import { soloEarned } from '../xp/xp.ts';
import { XpLine } from '../xp/XpLine.tsx';
import { ShareButton } from '../share/ShareButton.tsx';
import { sharedHand } from '../share/words.ts';
import { RunBars } from './RunBars.tsx';
import type { Best } from './best.ts';
import { useBest } from './useBest.ts';
import { useMedia } from './useMedia.ts';
import './solo.css';

const t = text.solo;

export interface ResultProps {
  run: Run;
  records: Records;
  onNext(): void;
  onHome(): void;
  /** For showing a state on its own. Worked out from the cards when left out. */
  best?: Best;
}

/** One hand (or round) after it ends: what it was, what it paid, and where the run stands. */
export function ResultScreen({ run, records, onNext, onHome, best: given }: ResultProps) {
  const { mode } = run, hand = run.done.at(-1)!;
  const page = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const wide = useMedia('(min-width: 900px)');
  /** One hand on a wide screen has room for both arrangements next to each other. */
  const beside = wide && mode === 'one';
  const record = beats(hand.points, hand.bestBefore);

  const [progress, setProgress] = useState<Progress>({ rows: 0, stage: 'reading' });
  const [open, setOpen] = useState(false);
  const scene = useMemo(() => new BoardScene(() => page.current, hand.boards, record ? t.newBest[mode] : null, setProgress), [hand.id]);
  const found = useBest(hand.dealt, hand.boards.length), best = given ?? found;
  const ready = typeof best === 'object' ? best : null;
  const done = progress.stage === 'done';

  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  const show = (next: boolean) => {
    if (!ready) return;
    setOpen(next);
    if (next && beside) title.current?.focus({ preventScroll: true }); // the button makes way for the cards
    // After the page has made room, so the cards know where to go.
    requestAnimationFrame(() => scene.place(places(hand.boards, next ? ready : null, beside)));
  };
  useEffect(() => { if (open) show(false); }, [beside]);

  const swapped = open && !beside && ready;
  const { heading, line } = words(run, hand, record);
  return (
    <main className={`solo result ${mode} ${progress.stage}`}>
      <StageView scene={scene} label={t.boardAfter} />
      <div className="page" ref={page}>
        <header>
          <h1 ref={title} tabIndex={-1}>{swapped ? bestTitle(ready) : done ? heading : t.heading[mode](run.done.length, lengthOf(mode))}</h1>
          <p>{swapped ? bestLine(ready, hand) : done ? line : '\u00a0'}</p>
          <button className="btn quiet home" onClick={onHome}>{t.home}</button>
        </header>
        <p className="sr" role="status">{done ? `${heading}. ${line}` : ''}</p>

        <div className="boards">
          {hand.boards.map((b, i) => (swapped
            ? <Board key={i} index={i} label={hand.boards.length > 1 ? t.hand(i + 1) : t.best} board={asBoard(ready.boards[i]!)} shown={3} unsure={!ready.exact && hand.boards.length === 1} />
            : <Board key={i} index={i} label={hand.boards.length > 1 ? t.hand(i + 1) : t.yours} board={b} shown={progress.rows - i * 3} />))}
          {beside && open && ready && <Board index={1} label={t.best} board={asBoard(ready.boards[0]!)} shown={3} unsure={!ready.exact} note={bestLine(ready, hand)} />}
        </div>

        {mode === 'one' && !(beside && open) && <Numbers run={run} records={records} fresh={record && done} />}
        <RunBars mode={mode} points={run.done.map((d) => d.points)} counted={done || progress.rows >= hand.boards.length * 3 ? run.done.length : run.done.length - 1} latest={run.done.length - 1}>
          <span className="quiet-text">{t.runAfter[mode](run.done.length)}</span>
          <b>{totalOf(run)}</b>
          <span className="quiet-text">{mode === 'one' ? records.one.bestRun !== null && t.bestRunIs(records.one.bestRun) : records.two.bestRound !== null && t.bestRoundIs(records.two.bestRound)}</span>
        </RunBars>

        <XpLine earned={[soloEarned(hand)]} shown={done} />
        {!(beside && open) && (
          <button className="btn best" disabled={!ready} onClick={() => show(!open)}>
            {best === 'failed' ? t.noBest : !ready ? t.looking : open ? t.showYours : beside ? t.showBest : t.showBestShort}
          </button>
        )}
        {done && <ShareButton what={sharedHand(mode, hand)} className="btn share" />}
        <button className="btn gold next" onClick={onNext}>{isLast(run) ? t.seeRun : t.next[mode]}</button>
      </div>
    </main>
  );
}

function Board({ index, label, board, shown, unsure = false, note }: { index: number; label: string; board: BoardResult; shown: number; unsure?: boolean; note?: string }) {
  const rows = rowsFromSpots(board.spots), read = shown >= 3;
  const why = board.status === 'foul' ? t.foul : board.status === 'out-of-time' ? t.timeUp : null;
  return (
    <section className="board" data-felt={index} aria-label={`${label}: ${read ? why ?? t.points(board.points) : ''}`}>
      <div className="tally" aria-hidden="true">
        <span>{label}</span>
        <b className={board.points ? 'pays' : ''}>{read ? (unsure ? `${board.points}+` : board.points) : ''}</b>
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
      {note && <p className="sr" role="status">{t.bestPoints(board.points)}. {note}</p>}
    </section>
  );
}

function Numbers({ run, records, fresh }: { run: Run; records: Records; fresh: boolean }) {
  const average = averageOf(run);
  return (
    <dl className="numbers" aria-label={t.records}>
      <div><dt>{t.bestHand}</dt><dd className={fresh ? 'pays' : ''}>{records.one.bestHand ?? '–'}</dd></div>
      <div><dt>{t.bestRun}</dt><dd>{records.one.bestRun ?? '–'}</dd></div>
      <div><dt>{t.average.one}</dt><dd>{oneDecimal(average)}</dd></div>
      <div><dt>{t.clean.one}</dt><dd>{t.outOf(cleanHands(run), run.done.length)}</dd></div>
    </dl>
  );
}

export const oneDecimal = (n: number): string => String(Math.round(n * 10) / 10);

function words(run: Run, hand: Done, record: boolean): { heading: string; line: string } {
  const { mode } = run, clean = hand.boards.filter((b) => b.status === 'played').length;
  if (record) return { heading: t.newBest[mode], line: t.beatBy(hand.points, hand.points - hand.bestBefore!) };
  if (!clean) {
    const late = hand.boards.some((b) => b.status === 'out-of-time');
    return { heading: late ? t.timeUp : t.foul, line: late ? t.timeWhy : t.foulWhy };
  }
  const heading = t.points(hand.points);
  if (!hand.points) return { heading, line: clean === hand.boards.length ? t.nothing : t.foulWhy };
  return { heading, line: hand.bestBefore === null ? t.first : t.toBeat(hand.bestBefore) };
}
const bestTitle = (best: Best) => (best.exact ? t.bestPoints(best.points) : t.bestAtLeast(best.points));
const bestLine = (best: Best, hand: Done) => (!best.exact ? t.bestUnsure : best.points > hand.points ? t.bestMissed(best.points - hand.points) : t.bestSame);
const asBoard = (rows: Rows): BoardResult => {
  const bonuses = rowBonuses(rows);
  return { spots: rows.flat(), status: 'played', bonuses, points: bonuses[0] + bonuses[1] + bonuses[2] };
};
const cardName = (c: Card) => t.card(text.cards.rank[valueOf(c)] ?? (rankOf(c) === 'T' ? '10' : rankOf(c)), t.suits[suitOf(c)]);

function places(boards: BoardResult[], best: Best | null, beside: boolean): Place[] {
  const yours = boards.flatMap((b, board) => b.spots.flatMap((id, spot) => (id ? [{ id, board, spot, grey: b.status !== 'played' }] : [])));
  if (!best) return yours;
  const theirs = best.boards.flatMap((rows, board) => rows.flat().map((id, spot) => ({ id, board: beside ? 1 : board, spot, grey: false })));
  return beside ? [...yours, ...theirs] : theirs;
}
