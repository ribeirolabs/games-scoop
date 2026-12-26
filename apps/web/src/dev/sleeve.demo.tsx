import { useState } from 'react';
import type { Special } from '@scoop/rules';
import { WinScreen } from '../sleeve/WinScreen.tsx';

/** `#/dev/sleeve/win`, `/third`, `/keep` (right at the choice), `/blank`, `/back`: winning a special card, without the game around it. Saves nothing. */
const CASES: Record<string, { offered: (Special | null)[]; picked: number | null; held: Special[] }> = {
  win: { offered: ['sweep', 'change', null], picked: null, held: [] },
  rare: { offered: ['double', 'look', null], picked: null, held: ['loose'] },
  third: { offered: [null, 'more', 'look'], picked: null, held: ['look', 'change'] },
  keep: { offered: [null, 'more', 'look'], picked: 1, held: ['look', 'change'] },
  blank: { offered: [null, null, null], picked: null, held: [] },
  back: { offered: ['sweep', 'double', null], picked: 1, held: [] },
};
export default function SleeveDemo() {
  const at = location.hash.split('/')[3]?.split('?')[0] ?? 'win', [n, again] = useState(0), [picked, pick] = useState<number | null>(null), one = CASES[at] ?? CASES.win!;
  return (
    <div className="fill" style={{ background: 'var(--felt)' }}>
      <WinScreen key={n} win={{ mark: 200, ...one, picked: picked ?? one.picked }} begun onPick={pick} onThird={() => {}} onKeep={() => { pick(null); again(n + 1); }} />
    </div>
  );
}
