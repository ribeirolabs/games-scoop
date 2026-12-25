/** Cards to start from. Every one is a table somebody could have. `.` is an empty spot. */
import { DECK } from 'poker-hands';
export const DEALS = {
  going: ['Under way', 'Ks Kd . 4c 5d 6s 7h 8c Ts Th Td 3s .', '9h 9c . 2d 2s 7c 7d . Ah Jh 8h 5h .', '3h Qd Jc 2c', '5s Qh Ad 6c'],
  long: ['Long names', 'Qs Qh Qc 5s 6s 7s 8s 9s Ac Ad Ah As 4d', 'Kd Kh Ks 5h 6h 7h 8h 9h Js Jd Jh Jc 2d', '3c 8d', 'Tc 4s'],
  foul: ['A foul', 'Ac As Ad Kh Kc 9s 7d 4c Qs Jd 8c 6h 3s', 'Jh Js 5c Ts Td 8h 3d 2s Ah Kd 7s 5d 4h', '2h 9d', '6c 9c'],
  empty: ['No cards yet', '', '', '', ''],
};
const row = (s) => Array.from({ length: 13 }, (_, i) => { const c = s.split(' ')[i]; return c && c !== '.' ? c : null; });
export function deal(key, two) {
  const [, one, other, left, left2] = DEALS[key], boards = two ? [row(one), row(other)] : [row(one)], each = two ? 30 : 15;
  const used = [...boards.flat(), ...`${left} ${two ? left2 : ''}`.split(' ')].filter(Boolean);
  // The rest of the deal, spread through the deck.
  const free = DECK.filter((c) => !used.includes(c)).sort((a, b) => DECK.indexOf(a) * 23 % 52 - DECK.indexOf(b) * 23 % 52);
  return { dealt: [...used, ...free].slice(0, Math.max(each, used.length)), boards };
}
