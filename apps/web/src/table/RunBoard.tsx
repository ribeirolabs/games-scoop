import type { CSSProperties } from 'react';
import type { SoloRun } from '../contracts.ts';
import { text } from '../text/index.ts';

const t = text.arrange.run;

/** One hand is not a streak yet. */
export const onStreak = ({ streak = 0 }: SoloRun): boolean => streak > 1;

/** The solo chalkboard. Points of finished hands only: nothing here knows about the cards on the table. */
export function RunBoard({ run, two, style }: { run: SoloRun; two: boolean; style: CSSProperties }) {
  const mode = two ? 'two' : 'one', at = run.done.length;
  const boxes = (
    <ol className="tb-hands" aria-label={t.finished[mode]}>
      {Array.from({ length: run.of }, (_, i) => (
        <li key={i} data-now={i === at || undefined} data-done={i < at || undefined} aria-hidden={i >= at || undefined} aria-label={i < at ? t.points[mode](i + 1, run.done[i]!) : undefined}>{run.done[i]}</li>
      ))}
    </ol>
  );
  const best = (label: string, points: number | null) => <p>{label} {points === null ? <span>{t.none}</span> : <b className="tb-gold">{points}</b>}</p>;
  const round = <h1><span>{t.unit[mode]}</span> <b>{t.nth(Math.min(at + 1, run.of), run.of)}</b></h1>;
  if (two) return (
    <div className="tb-chalk tb-line" style={style}>
      <p className="tb-title">{t.twoHands}</p>
      {boxes}
      {round}
      <p>{t.thisRun} <b>{run.total}</b></p>
      {best(t.bestOne.two, run.bestOne)}
    </div>
  );
  return (
    <div className="tb-chalk tb-board" style={style}>
      <div className="tb-now">
        <p>{t.thisRun} <b>{run.total}</b></p>
        {round}
      </div>
      {boxes}
      <hr />
      {best(t.bestOne.one, run.bestOne)}
      {onStreak(run) ? <p className="tb-gold">{text.open.streak(run.streak!)}</p> : best(t.bestRun, run.bestRun)}
    </div>
  );
}
