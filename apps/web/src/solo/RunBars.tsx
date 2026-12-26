import type { CSSProperties, ReactNode } from 'react';
import { plain, text } from '../text/index.ts';
import { lengthOf, unitOf, type Mode } from './run.ts';

/** The run so far, a bar for each hand. `children` is the caption next to it. */
export function RunBars({ mode, points, counted, latest, children }: { mode: Mode; points: number[]; counted: number; latest?: number | undefined; children?: ReactNode }) {
  const most = Math.max(24, ...points);
  return (
    <div className="run">
      {children && <div className="sum">{children}</div>}
      <ol className="bars">
        {Array.from({ length: lengthOf(mode) }, (_, i) => {
          const p = points[i], known = p !== undefined && i < counted;
          return (
            <li key={i} className={i === latest ? 'latest' : ''} aria-label={known ? text.solo.bar[unitOf(mode)](i + 1, p) : undefined} aria-hidden={!known} style={{ '--part': known ? Math.max(0, p / most) : 0 } as CSSProperties}>
              <span className="value">{known ? plain(p) : ''}</span>
              <span className="bar" />
              <span className="number">{i + 1}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
