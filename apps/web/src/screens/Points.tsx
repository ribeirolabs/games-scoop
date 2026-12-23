import type { ReactNode } from 'react';
import { BONUSES, POINTS } from '@scoop/rules';
import { signed, text } from '../text/index.ts';
import { Button, ButtonLink, Dialog, Sheet } from '../ui/index.ts';

const t = text.menus.points;
/** 6s, queens. Numbers stay numbers so the table is quick to read. */
const rank = (value: number) => (value < 11 ? `${value}s` : text.cards.ranks[value]!);
/** A sample of the top row, since all 22 would be a wall. Points always come from the rules. */
const pairs = [6, 8, 10, 12, 14].filter((v) => BONUSES.topPair[v]), threes = [2, 14];
const byKind = (row: 'middle' | 'bottom'): [string, number][] => [
  ...Object.entries(BONUSES[row]).map(([kind, points]): [string, number] => [t.kinds[kind] ?? kind, points]),
  [t.royal, BONUSES.royal[row]],
];
const columns: { name: string; rows: [string, number][]; note?: string }[] = [
  { name: text.cards.rows[0]!, rows: [...pairs.map((v): [string, number] => [t.pairOf(rank(v)), BONUSES.topPair[v]!]), ...threes.map((v): [string, number] => [t.threeOf(rank(v)), BONUSES.topThree[v]!])], note: t.between },
  { name: text.cards.rows[1]!, rows: byKind('middle') },
  { name: text.cards.rows[2]!, rows: byKind('bottom') },
];

export function PointsGuide({ close }: { close: ReactNode }) {
  return (
    <div className="points">
      <header><h1>{t.title}</h1>{close}</header>
      <ul className="points-rules">
        <li><b>{POINTS.row}</b>{t.row}</li>
        <li><b>{signed(POINTS.scoop)}</b>{t.scoop}</li>
        <li><b>{signed(-POINTS.foul)}</b>{t.foul}</li>
      </ul>
      <div className="points-columns">
        {columns.map(({ name, rows, note }) => (
          <section key={name}>
            <h2 id={`points-${name}`}>{name}</h2>
            <table aria-labelledby={`points-${name}`}>
              <thead><tr><th scope="col">{t.hand}</th><th scope="col">{t.bonus}</th></tr></thead>
              <tbody>{rows.map(([hand, points]) => <tr key={hand}><th scope="row">{hand}</th><td>{signed(points)}</td></tr>)}</tbody>
            </table>
            {note && <p className="quiet">{note}</p>}
          </section>
        ))}
      </div>
    </div>
  );
}

export const PointsPage = () => <Sheet className="points-page"><PointsGuide close={<ButtonLink to="#/how" height={44}>{t.close}</ButtonLink>} /></Sheet>;
/** Over a game in progress. */
export const PointsDialog = ({ onClose }: { onClose(): void }) => <Dialog label={t.title} className="wide" onClose={onClose}><PointsGuide close={<Button height={44} onClick={onClose}>{t.close}</Button>} /></Dialog>;
