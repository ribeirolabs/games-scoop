import { useEffect, useId, useState } from 'react';
import type { MatchEndProps } from '../contracts.ts';
import { S, StageView, wake } from '../kit/index.ts';
import { signed, text } from '../text/index.ts';
import { XpCorner } from '../xp/XpLine.tsx';
import { Facts, hasFacts } from './standings/Facts.tsx';
import { podium } from './standings/order.ts';
import { PodiumScene } from './standings/PodiumScene.ts';
import './standings/standings.css';
import { useSeats } from './standings/useSeats.ts';
import { nameOf, winnerTitle } from './standings/words.ts';

/** The podium, then what to do next. */
export function MatchEndScreen({ seats: live, you, facts, earned = null, late = null, onPlayAgain, onHome }: MatchEndProps) {
  const t = text.standings, id = useId();
  const seats = useSeats(live, 'match');
  const [done, setDone] = useState(false);
  // Fixed when the screen opens. Someone leaving afterwards does not change who won.
  const [rows] = useState(() => podium(seats));
  const [scene] = useState(() => new PodiumScene(rows, you, () => setDone(true)));
  useEffect(() => scene.update(seats), [scene, live]);
  const [told] = useState(() => (hasFacts(facts) ? facts : null));
  const tap = (then: () => void) => () => { wake(); S.drop(); then(); };

  return (
    <section className={`st safe st-end ${told ? 'st-told' : ''}`} aria-labelledby={id}>
      <div className="st-main">
        <h2 id={id} className="st-aloud">{winnerTitle(rows, you).join(' ')}</h2>
        <div aria-hidden="true"><StageView scene={scene} label={t.aloud.final} /></div>
        <table className="st-aloud">
          <caption>{t.aloud.final}</caption>
          <thead><tr>{[t.aloud.place, t.aloud.player, t.total].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.seat}><td>{r.place}</td><th scope="row">{nameOf(r, you)}</th><td>{signed(r.total)}</td></tr>)}</tbody>
        </table>
        <p className="st-aloud" role="status">{done ? winnerTitle(rows, you).join(' ') : ''}</p>
        <XpCorner earned={[earned]} late={late} shown={done} />
      </div>
      <footer className="st-foot">
        {told && <Facts facts={told} rows={rows} you={you} shown={done} />}
        {!done ? <p className="st-hold">{t.hold}</p> : (
          <>
            {!onPlayAgain && <p className="st-wait"><span>{t.waitingForHost}</span></p>}
            <div className="st-buttons">
              <button className="st-button" onClick={tap(onHome)}>{t.leave}</button>
              {onPlayAgain && <button className="st-button st-go" onClick={tap(onPlayAgain)}>{t.playAgain}</button>}
            </div>
          </>
        )}
      </footer>
    </section>
  );
}
