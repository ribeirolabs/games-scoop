import type { Face, SeatView, Showdown } from '@scoop/protocol';
import { settle, type Entry, type Rows } from '@scoop/rules';
import type { Card } from 'poker-hands';
import { useState } from 'react';
import { wake } from '../kit/index.ts';
import { changeSettings, useSettings } from '../settings.ts';
import { ShowdownScreen } from '../show/ShowdownScreen.tsx';

/** '#/dev/showdown/<key>' opens one moment. Hands are yours, Bia's, Marina's and Teo's: rows, 'late', 'out' (sat out) or 'away' (not dealt in). */
interface Moment { name: string; hands: string[]; before?: number[]; bonuses?: boolean }

const MY_FOUL = 'Qs Qd 4c | Ah Jh 8h 6h 3h | 9d 8c 7s 6d 5c';
const RICH = 'Ks Kc 2d | Ts Td Tc 4s 2c | As Js 8s 5s 3s';
const RICH_FOUL = 'Ks Kc 2d | As Js 8s 5s 3s | Ts Td Tc 4s 2c';
const PLAIN = '9c 7d 3c | Jd Jc 4h 2h Qh | Kd Ad 5d 4d 3d';
const WIN = ['7d 3h 2d | 6h 6s Js 9c 8d | Ad Ah Kh Ks Qc', '7h 5h 3c | 4s 4h Qs Jd 9h | Kd Kc 8c 8s As'];
const TABLE = ['Ks 8d 5s | Ac 5h 4c 3c 2h | 9c 9h 9d Jd Js', 'Ts 5c 2c | 7h 7d 4h 4d Jh | Ad Kc Qs Jc Th', '4s 3s 2s | Td Tc 8h 8s Qc | 6c 6s 6h Kh Kd', '9s 8c 3h | As Ah 7c 7s Qh | Qd 6d 5d 3d 2d'];

const MOMENTS: Record<string, Moment> = {
  rules: {
    name: 'Round 4 (+40)', before: [14, -5, 22, -31],
    hands: ['Qs Qd 4c | 5c 6d 7s 8c 9d | Ah Jh 9h 6h 3h', '3d 3c Ad | 5h 6s 7d 8s 9s | Qh Th 8h 7h 2h', 'As 9c 4s | Js Jd 5s 5d Tc | Ks Kd Kc 2s 2d', 'Kh 8d 4d | Ac Qc Jc 7c 2c | Ts Td 4h 3s 6c'],
  },
  win: { name: 'Win by one', hands: WIN },
  loss: { name: 'Lose two rows', hands: ['7s 6d 3h | 4s 4d Kh Th 9s | Tc 9c 8c 7c 2c', '4h 3c 2d | Qs Qc Jd 9d 8h | 6h 6c 6s Ac Ah'] },
  tie: { name: 'A tied row', hands: ['5h 4c 2s | Kh Kd 9c 7s 3d | Ad Jd 8d 6d 2d', '5s 4d 2c | Ks Kc 9h 7d 3s | Ac Jc 8c 6c 3c'] },
  chance: { name: 'Chance, missed', hands: ['3d 3s Js | 6c 6s 4c 4h Ac | Qd Jh Td 9d 8h', '8s 4s 2h | Tc Th Kd Jc 9s | 5d 5s 5c Qh Qc'] },
  bonus: { name: 'Big bonus', hands: ['Qc 9s 8h | 3d 3h 3s 4h 4s | Js Jc Jh 5h 5d', 'Jd 8c 4c | As Ac Kd Kc Qh | 9h 8s 7h 6h 5s', '4d 3c 2d | Ks Kh Qs 7c 6s | Ad Qd Td 7d 6d', '7s 6c 5c | 2c 2s 2h Ah 8d | Tc Ts Th 9c 9d'] },
  theirs: { name: 'Their bonuses', hands: ['3d 3s Js | 6c 6s 4c 4h Ac | Qd Jh Td 9d 8h', '8s 4s 2h | Tc Th Kd Jc 9s | 5d 5s 5c Qh Qc', 'Jd Ts 7c | 7d 6h 5h 4d 3h | Kh Ks Kc 8c 8d', 'Qs 6d 3c | 2c 2d 2s 7s 7h | Ad Ah As 9c 9h'] },
  scoop: { name: 'Scoop', hands: ['Th 9c 5h | Ah 5s 4d 3c 2c | Qh Qd Qc Ks Kd', '6s 3d 2d | 4c 4h Qs Jc 9s | Ad 8d 7d 6d 5d'] },
  scoop2: { name: 'Scoop two of three', hands: ['Td 3h 2c | Js Jd 7h 7d Kd | Ac As Ad Qs Qc', 'Jc Ts 2s | 6d 5h 4s 3c 2d | 9s 9c 9d Ks Kc', '6s 5d 4h | Kh Jh Tc 9h 7c | 8d 8c 8s 3s 3d', '7s 6c 2h | 5s 5c 4c 4d Qd | Ah Qh Th 8h 6h'] },
  table: { name: 'Whole table', hands: TABLE },
  table3: { name: 'Whole table, 3 players', hands: ['Th 9c 5h | Ah 5s 4d 3c 2c | Qh Qd Qc Ks Kd', '6s 3d 2d | 4c 4h Qs Jc 9s | Ad 8d 7d 6d 5d', '7c 6c 3h | Ac As Js Td 8c | Kh 9h 8h 7h 6h'] },
  scooped: { name: 'Scooped', hands: ['5h 4d 2h | 8h 8c Ah 9d 7c | Ks Qs Js 8s 6s', '9h 5d 2s | Tc Th As Kc Qc | 6h 6c 6d Jd Jh'] },
  scooped2: { name: 'Scooped by two', hands: ['5h 4d 2h | 8h 8c Ah 9d 7c | Ks Qs Js 8s 6s', '9h 5d 2s | Tc Th As Kc Qc | 6h 6c 6d Jd Jh', 'Qh 9c 4s | 7s 7h 3s 3h Ac | Ad Kd Qd Td 2d', '5s 4h 3d | Kh Ts 9s 8d 7d | Jc 5c 4c 3c 2c'] },
  both: { name: 'Scooped and scoop', hands: ['8s 5c 4s | 6s 6c 2c 2d Js | 3d 3h 3s Ks Kc', '5s 3c 2h | Th Td 9s 9c 6h | As Ad Jd Jc Kh', 'Kd 6d 5d | 7c 7s 7d 4c 4h | Qs Qd Qc 8d 8c', '5h 4d 2s | Ts Tc Ac 9d 7h | Ah Qh Jh 9h 8h'] },
  foul: { name: 'You foul', hands: [MY_FOUL, RICH, PLAIN] },
  foul1: { name: 'You foul, 2 players', hands: [MY_FOUL, RICH] },
  late: { name: 'Your time ran out', hands: ['late', RICH, PLAIN] },
  late1: { name: 'Time ran out, 2 players', hands: ['late', RICH] },
  theyfoul: { name: 'They foul, 2 players', hands: [PLAIN, RICH_FOUL] },
  theylate: { name: 'They run out of time', hands: [WIN[0]!, 'late'] },
  mixed: { name: 'One fouls, one late, one sat out', hands: [PLAIN, RICH_FOUL, 'late', 'out'] },
  allfoul: { name: 'Both foul', hands: [MY_FOUL, RICH_FOUL] },
  watch: { name: 'You sat out', hands: ['out', ...TABLE.slice(1)] },
  watch2: { name: 'You sat out, one fouls', hands: ['out', RICH_FOUL, PLAIN] },
  away: { name: 'Someone sat out', hands: [WIN[0]!, 'out', WIN[1]!] },
  gone: { name: 'Someone is away', hands: [WIN[0]!, 'away', WIN[1]!] },
  iamaway: { name: 'You are away', before: [12, 0, 0, 0], hands: ['away', ...TABLE.slice(1)] },
  iamaway3: { name: 'You are away, 3 players', before: [12, 0, 0], hands: ['away', RICH, PLAIN] },
  nobonus: { name: 'Bonuses off', hands: [PLAIN, RICH], bonuses: false },
};

const PEOPLE: [string, Face][] = [['You', 'you'], ['Bia', 'bia'], ['Marina', 'marina'], ['Teo', 'teo']];
const parse = (hand: string): Rows => hand.split(' | ').map((row) => row.split(' ') as Card[]) as Rows;

function make({ hands, before, bonuses = true }: Moment): { showdown: Showdown; seats: SeatView[] } {
  const dealt = hands.map((_, seat) => seat).filter((seat) => hands[seat] !== 'away');
  const entries = dealt.map((seat) => hands[seat]!).map((h): Entry => (h === 'late' ? { status: 'out-of-time' } : h === 'out' ? { status: 'sat-out' } : { status: 'played', rows: parse(h) }));
  const result = settle(entries, { bonuses }), start = before ?? hands.map(() => 0);
  return {
    showdown: { seats: dealt, rows: entries.map((e) => (e.status === 'played' ? e.rows : null)), result, before: dealt.map((seat) => start[seat]!) },
    seats: hands.map((h, seat) => ({
      seat, name: PEOPLE[seat]![0], face: PEOPLE[seat]![1], connected: h !== 'away' && h !== 'out', heldUntil: null, away: h === 'away', returning: false, ready: false, set: true, placed: 13,
      total: start[seat]! + (result.players[dealt.indexOf(seat)]?.points ?? 0),
    })),
  };
}

export default function ShowdownDemo() {
  const [now, play] = useState(() => ({ key: location.hash.split('/')[3] ?? '', run: 0 }));
  const [done, setDone] = useState(false);
  const { lessMotion, sound } = useSettings();
  const start = (key: string) => { wake(); setDone(false); play({ key, run: now.run + 1 }); };
  const moment = MOMENTS[now.key];
  if (moment && !done) return <main style={{ position: 'relative', height: '100%' }}><ShowdownScreen key={now.run} {...make(moment)} you={0} onDone={() => { document.title = 'done'; setDone(true); }} /></main>;

  const look = { minHeight: 48, padding: '0 14px', background: 'var(--panel-shade)' };
  return (
    <main style={{ padding: 16, display: 'grid', gap: 12, height: '100%', overflow: 'auto', alignContent: 'start' }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {moment && <button style={{ ...look, background: 'var(--gold)', color: 'var(--ink)' }} onClick={() => start(now.key)}>Again: {moment.name}</button>}
        <button style={look} aria-pressed={lessMotion} onClick={() => changeSettings({ lessMotion: !lessMotion })}>Less motion: {lessMotion ? 'on' : 'off'}</button>
        <button style={look} aria-pressed={sound} onClick={() => changeSettings({ sound: !sound })}>Sound: {sound ? 'on' : 'off'}</button>
      </div>
      <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
        {Object.entries(MOMENTS).map(([key, m]) => {
          const { seats } = make(m), points = seats[0]!.total - (m.before?.[0] ?? 0);
          return <button key={key} style={look} onClick={() => start(key)}>{m.name} <span style={{ color: 'var(--gold-lit)' }}>{points}</span></button>;
        })}
      </div>
    </main>
  );
}
