import { useEffect, useState } from 'react';
import type { SeatView } from '@scoop/protocol';
import { changeSettings, useSettings } from '../settings.ts';
import { MatchEndScreen } from '../show/MatchEndScreen.tsx';
import { cases, ends } from '../show/standings/samples.ts';
import { StandingsScreen } from '../show/StandingsScreen.tsx';

/** `#/dev/standings/3` opens the third case. Add `/clean` to hide the controls. */
const all = [...Object.keys(cases), ...Object.keys(ends).map((n) => `End: ${n}`)];
const [, , , first, clean] = location.hash.split('/');

export default function StandingsDemo() {
  const [i, setI] = useState(Math.max(0, Number(first ?? 1) - 1)), [take, setTake] = useState(0), less = useSettings().lessMotion;
  const name = all[i]!, end = name.startsWith('End: ') ? ends[name.slice(5)] : undefined, again = () => setTake(take + 1);
  return (
    <main style={{ position: 'fixed', inset: 0 }}>
      {end
        ? <MatchEndScreen key={`${i}-${take}`} seats={end.seats} you={end.you} facts={end.facts ?? null} onPlayAgain={end.host ? again : undefined} onHome={again} />
        : <Standings key={`${i}-${take}`} name={name} />}
      {!clean && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, display: 'flex', gap: 8, padding: 4, font: '14px sans-serif', opacity: 0.8 }}>
          <select aria-label="Case" value={i} onChange={(e) => { setI(+e.target.value); history.replaceState(null, '', `#/dev/standings/${+e.target.value + 1}`); }} style={{ flex: 1 }}>
            {all.map((n, k) => <option key={n} value={k}>{n}</option>)}
          </select>
          <button onClick={again}>Replay</button>
          <button onClick={() => changeSettings({ lessMotion: !less })}>{less ? 'Less motion' : 'Full motion'}</button>
        </div>
      )}
    </main>
  );
}

/** Plays the server: the others get ready one by one, and you do when you tap. */
function Standings({ name }: { name: string }) {
  const c = cases[name]!, [seats, setSeats] = useState(c.seats), [deadline] = useState(() => Date.now() + 38_000);
  const ready = (seat: number) => setSeats((all: SeatView[]) => all.map((s) => (s.seat === seat && s.connected && !s.away ? { ...s, ready: true } : s)));
  useEffect(() => {
    const timers = c.seats.slice(1).map((s, i) => setTimeout(() => ready(s.seat), 11_000 + i * 4_000));
    return () => timers.forEach(clearTimeout);
  }, []);
  // A fresh copy each time, as if it had just come over the wire.
  return <StandingsScreen {...c} showdown={structuredClone(c.showdown)} seats={seats} deadline={c.paused ? null : deadline} onNext={() => setTimeout(() => ready(c.you), 200)} />;
}
