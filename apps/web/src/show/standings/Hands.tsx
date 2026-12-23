import { useState } from 'react';
import type { SeatIndex, SeatView, Showdown } from '@scoop/protocol';
import type { Card } from 'poker-hands';
import { StageView } from '../../kit/index.ts';
import { signed, text } from '../../text/index.ts';
import { shownHands } from './hands.ts';
import { HandsScene } from './HandsScene.ts';

/** Everyone's rows, over the standings but not over the clock and the buttons. Fixed when it opens. */
export function Hands({ id, showdown, seats, you }: { id: string; showdown: Showdown; seats: SeatView[]; you: SeatIndex }) {
  const [hands] = useState(() => shownHands(showdown, seats, you)), [scene] = useState(() => new HandsScene(hands, you)), t = text.standings;
  return (
    <section id={id} className="st-hands" aria-label={t.aloud.hands}>
      <div aria-hidden="true"><StageView scene={scene} label={t.aloud.hands} /></div>
      <div className="st-aloud">
        {hands.map((h) => (
          <section key={h.seat} aria-label={h.label}>
            <h3>{h.label}, {signed(h.points)}{h.mark && `, ${h.mark}`}</h3>
            {h.rows && (
              <ul>{h.rows.map((r, i) => <li key={i}>{text.cards.rows[i]}: {r.hand}{r.bonus ? `, ${t.bonus} ${signed(r.bonus)}` : ''}. {r.cards.map(spoken).join(', ')}.</li>)}</ul>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}

function spoken(card: Card): string {
  const value = '23456789TJQKA'.indexOf(card[0]!) + 2, t = text.arrange.aloud;
  return t.card(text.cards.rank[value] ?? String(value), t.suits[card[1] as keyof typeof t.suits]);
}
