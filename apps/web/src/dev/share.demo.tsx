import { useEffect, useRef } from 'react';
import { parseCards } from 'poker-hands';
import { isFoul, rowBonuses, rowsFromSpots, settle, type Rows } from '@scoop/rules';
import { loadSprites } from '../kit/index.ts';
import { changeSettings, type Settings } from '../settings.ts';
import { drawPicture } from '../share/draw.ts';
import { sharedHand, sharedRound, type Shared } from '../share/words.ts';
import type { Mode } from '../solo/run.ts';

/** `#/dev/share/<name>` draws one shared picture, `#/dev/share` all of them. Scored by the real rules. */
const hand = (mode: Mode, hands: string[], bestBefore: number | null): Shared => {
  const boards = hands.map((h) => {
    const spots = parseCards(h), rows = rowsFromSpots(spots)!, foul = isFoul(rows), bonuses = foul ? ([0, 0, 0] as [number, number, number]) : rowBonuses(rows);
    return { spots, status: foul ? ('foul' as const) : ('played' as const), bonuses, points: bonuses[0] + bonuses[1] + bonuses[2] };
  });
  return sharedHand(mode, { id: 'demo', dealt: [], boards, points: boards.reduce((n, b) => n + b.points, 0), bestBefore });
};
const round = (...hands: string[]): Shared => {
  const rows = hands.map((h) => rowsFromSpots(parseCards(h)) as Rows);
  return sharedRound({ seats: hands.map((_, i) => i), rows, before: hands.map(() => 0), result: settle(rows.map((r) => ({ status: 'played', rows: r }))) }, 0)!;
};
const GOOD = '4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd', JACKS = 'Jc Jd 3h 5c 6d 7s 8c 9d 2h 5h 8h 9h Jh', FOUL = 'Ks Kh Kd Ts Th Td 7c 7h 4c 4s 2c Qs Qd';
const THEIRS = ['Kc 7d 2s Js Jc 6d 6s Ad Qs Qc Qd 3c 3s', 'As Jd 5c Kd Ks 7c 4d 2h Tc 9c 8h 7h 6h'];
const ALL: Record<string, [() => Shared, Partial<Settings>?]> = {
  good: [() => hand('one', [GOOD], 24)],
  royal: [() => round('9s 9d 4c 8c 8s 8d 5s 3d Ah Kh Qh Jh Th', ...THEIRS), { back: 'koi' }],
  best: [() => hand('one', ['Qc Qs 2c 4d 5d 6s 7d 8d Ts Js Qh Kh As'], 11), { room: 'aquarium', back: 'cat' }],
  foul: [() => hand('one', [FOUL], 24)],
  two: [() => hand('two', [GOOD, JACKS], 60)],
  'two-best': [() => hand('two', [GOOD, JACKS], 27), { room: 'night-train' }],
  'two-foul': [() => hand('two', [FOUL, JACKS], 27)],
  'online-foul': [() => round(FOUL, ...THEIRS.map((h) => h.replace('Kc', '2d').replace('Kd', '3d').replace('Ks 7c', 'Kc 8c')).slice(0, 1)), { room: 'rooftop', back: 'thirteen' }],
  nothing: [() => hand('one', ['2c 3s 5c 4h 4d 7c 9d Jh Ks Kh Qd 8s 6d'], 30), { room: 'laundromat' }],
  /** The longest names there are, and big numbers. */
  long: [() => round('Qs Qh Qd 5s 6s 7s 8s 9s Tc Jc Qc Kc Ac', ...THEIRS.map((h) => h.replace(/Q/g, '2'))), { room: 'mountain-hut', fourColours: false }],
  'two-long': [() => hand('two', ['Qs Qh Qd 5s 6s 7s 8s 9s Th Jh Qc Kh Ah', '8c 8d 8h 5d 6d 7d 8d 9d 5c 6c 7c 8s 9c'], 90), { room: 'ships-cabin' }],
};

export default function ShareDemo() {
  const at = location.hash.split('/')[3] ?? '';
  return <main style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>{(at ? [at] : Object.keys(ALL)).map((name) => <One key={name} name={name} />)}</main>;
}
function One({ name }: { name: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [what, look = {}] = ALL[name]!;
    void Promise.all([loadSprites(), document.fonts.load("56px 'Jersey 10'"), document.fonts.load("56px 'Jacquard 24'")]).then(() => {
      changeSettings({ room: 'back-room', back: 'lattice', fourColours: true, ...look });
      const c = drawPicture(what());
      c.id = `picture-${name}`;
      box.current?.replaceChildren(c);
    });
  }, [name]);
  return <div ref={box} />;
}
