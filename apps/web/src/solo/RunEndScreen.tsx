import { useEffect, useMemo, useRef, useState } from 'react';
import { StageView } from '../kit/index.ts';
import { text } from '../text/index.ts';
import { oneDecimal } from './ResultScreen.tsx';
import { averageOf, beats, bestOf, cleanHands, paidOf, totalOf, unitOf, type Records, type Run } from './run.ts';
import { soloEarned } from '../xp/xp.ts';
import { XpLine } from '../xp/XpLine.tsx';
import { RunBars } from './RunBars.tsx';
import { RunEndScene } from './RunEndScene.ts';
import './solo.css';

const t = text.solo;

export function RunEndScreen({ run, records, onAgain, onHome }: { run: Run; records: Records; onAgain(): void; onHome(): void }) {
  const { mode } = run, unit = unitOf(mode), best = bestOf(mode, records), page = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const points = paidOf(run), total = totalOf(run), record = unit === 'one' && beats(total, run.bestRunBefore);
  const [{ counted, stage }, setCount] = useState<{ counted: number; stage: 'reading' | 'record' | 'done' }>({ counted: 0, stage: 'reading' }), done = stage === 'done';
  const scene = useMemo(() => new RunEndScene(() => page.current, points, record ? t.newBestRun : null, (n, at) => setCount({ counted: n, stage: at })), [run.id]);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  const heading = done && record ? t.newBestRun : t.runOver;
  const line = !done ? '\u00a0' : record ? t.beatBy(total, total - run.bestRunBefore!) : unit === 'one' && run.bestRunBefore !== null ? t.bestRunIs(run.bestRunBefore) : unit === 'one' ? t.first : t.runTotal[unit](points.length);
  return (
    <main className={`solo run-end ${unit} ${stage}`}>
      <StageView scene={scene} label={t.runPicture} />
      <div className="page" ref={page}>
        <header>
          <h1 ref={title} tabIndex={-1}>{heading}</h1>
          <p>{line}</p>
        </header>
        <p className="sr" role="status">{done ? `${heading}. ${t.points(total)}. ${line}` : ''}</p>
        <div className="total" data-total aria-hidden="true" />
        <RunBars mode={mode} points={points} counted={counted} latest={done ? points.indexOf(Math.max(...points)) : undefined} />
        <dl className="numbers" aria-label={t.records}>
          <div><dt>{t.bestOfRun[unit]}</dt><dd>{Math.max(...run.done.map((d) => d.points))}</dd></div>
          <div><dt>{unit === 'one' ? t.bestRun : t.bestRound}</dt><dd className={record && done ? 'pays' : ''}>{(unit === 'one' ? best.run : best.hand) ?? '–'}</dd></div>
          <div><dt>{t.average[unit]}</dt><dd>{oneDecimal(averageOf(run))}</dd></div>
          <div><dt>{t.clean[unit]}</dt><dd>{t.outOf(cleanHands(run), points.length)}</dd></div>
        </dl>
        <XpLine earned={run.done.map(soloEarned)} shown={done} run />
        <button className="btn home" onClick={onHome}>{t.home}</button>
        <button className="btn gold next" onClick={onAgain}>{t.again}</button>
      </div>
    </main>
  );
}
