import { useEffect, useState } from 'react';
import { RANKS, SUITS, type Card } from 'poker-hands';
import { placedCount, SPOT_COUNT, type Spots } from '@scoop/rules';
import type { ArrangeProps } from '../contracts.ts';
import { spriteUrl, wake } from '../kit/index.ts';

/** A plain stand-in for the real arranging screen, so solo can be played before they are joined. Tap a card to place it, tap again to take it back. */
export function ArrangeStandIn(p: ArrangeProps) {
  const [boards, setBoards] = useState<Spots[]>(() => p.boards.map((b) => [...b]));
  useEffect(() => setBoards(p.boards.map((b) => [...b])), [p.dealId]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  const put = (next: Spots[]) => { setBoards(next); p.onArrange(next); };
  const flat = boards.flat(), hand = p.dealt.filter((c) => !flat.includes(c));
  const place = (c: Card) => { wake(); const at = flat.indexOf(null); put(boards.map((b, i) => b.map((x, k) => (i * SPOT_COUNT + k === at ? c : x)))); };
  const left = Math.max(0, Math.ceil((p.deadline - now) / 1000)), full = boards.every((b) => placedCount(b) === SPOT_COUNT);
  return (
    <main style={{ height: '100%', overflow: 'auto', padding: 16, textAlign: 'center' }} data-stand-in>
      <h1>{p.heading}</h1>
      <p>{p.note}</p>
      <p data-clock>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
      {boards.map((b, i) => (
        <div key={i} style={{ background: 'var(--felt)', padding: 8, margin: '8px auto', width: 'fit-content' }}>
          {[[0, 3], [3, 8], [8, 13]].map(([from, to]) => (
            <div key={from} style={{ display: 'flex', gap: 4, justifyContent: 'center', marginBottom: 4 }}>
              {b.slice(from, to).map((c, k) => (c
                ? <CardButton key={k} card={c} onClick={() => put(boards.map((x, j) => (j === i ? x.map((y) => (y === c ? null : y)) : x)))} />
                : <span key={k} style={{ width: 42, height: 62, background: '#0004' }} />))}
            </div>
          ))}
        </div>
      ))}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }} data-hand>{hand.map((c) => <CardButton key={c} card={c} onClick={() => place(c)} />)}</div>
      <p style={{ display: 'flex', gap: 24, justifyContent: 'center', padding: 16 }}>
        <button onClick={p.onPointsGuide}>Points guide</button>
        <button data-set disabled={!full} style={{ opacity: full ? 1 : 0.4 }} onClick={() => p.onSet(boards)}>Set hand</button>
      </p>
    </main>
  );
}

function CardButton({ card, onClick }: { card: Card; onClick(): void }) {
  const x = RANKS.indexOf(card[0] as (typeof RANKS)[number]), y = SUITS.indexOf(card[1] as (typeof SUITS)[number]);
  return <button aria-label={card} onClick={onClick} style={{ width: 42, height: 62, imageRendering: 'pixelated', background: `url(${spriteUrl('cards')}) -${x * 42}px -${y * 62}px` }} />;
}
