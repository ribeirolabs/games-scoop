import { useMemo, useRef, useState } from 'react';
import type { ShowdownProps } from '../contracts.ts';
import { StageView } from '../kit/index.ts';
import { text } from '../text/index.ts';
import { ShowdownScene } from './showdown/ShowdownScene.ts';

/** Plays the server's result, then calls `onDone` once. */
export function ShowdownScreen({ showdown, seats, you, onDone }: ShowdownProps) {
  const [said, setSaid] = useState('');
  const latest = useRef({ showdown, seats, onDone });
  latest.current = { showdown, seats, onDone };

  // The table is sent again on every change, so the same round arrives as new objects. Only a different round starts over.
  const round = JSON.stringify([showdown, you]);
  const scene = useMemo(
    () => new ShowdownScene({ showdown: latest.current.showdown, seats: latest.current.seats, you, say: setSaid, onDone: () => latest.current.onDone() }),
    [round],
  );

  return (
    <>
      <div className="show-around"><div className="safe"><StageView scene={scene} label={text.showdown.label} /></div></div>
      <p role="status" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap', pointerEvents: 'none' }}>{said}</p>
    </>
  );
}
