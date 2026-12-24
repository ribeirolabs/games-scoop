import { useEffect, useRef, useState } from 'react';
import { cost } from './room.js';
import { NUMBERS } from './numbers.js';

const FIRST = [
  ['night-train', 'The mood the game already has, and the best movement of the eight: the country goes by in the strip above the players, so a phone gets it too.'],
  ['laundromat', 'The furthest from today. Cold light, brown laminate, round doors. You can still see the drum turn on a phone.'],
  ['mountain-hut', 'The warm one, to balance the other two. The stitched blanket makes the table itself look different, which is most of what a phone shows.'],
];
/** What this device manages right now, with the place you came from. */
function Here() {
  const [t, set] = useState('Measuring…');
  useEffect(() => {
    const was = { ...cost }, a = performance.now();
    const id = setTimeout(() => { const n = cost.frames - was.frames; set(n ? `${Math.round((n / (performance.now() - a)) * 1000)} frames a second, ${((cost.whole - was.whole) / n).toFixed(1)} ms of code per frame.` : 'Nothing was drawn.'); }, 1500);
    return () => clearTimeout(id);
  }, []);
  return <span role="status">{t}</span>;
}
export function Notes({ envs, close, go }) {
  const top = useRef(null);
  useEffect(() => top.current.focus(), []);
  const named = (id) => envs.find((e) => e.id === id);
  return (
    <div className="notes" role="dialog" aria-modal="true" aria-label="Notes and numbers" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div>
        <div className="head"><h1>Notes and numbers</h1><button type="button" ref={top} onClick={close}>Close</button></div>

        <h2>Which three first</h2>
        <ol>{FIRST.map(([id, why]) => <li key={id}><button type="button" onClick={() => go(named(id))}>{named(id).name}</button><p>{why}</p></li>)}</ol>
        <p>Next in line is the ship's cabin. The rooftop is the quietest and shows the least on a phone.</p>

        <h2>Just as easy to read</h2>
        <p>Every table is exactly as light as today's; only the hue changes. So a card stands out equally everywhere. The grain and the light shift it a little, and this is the range, measured on the painted pixels where cards and words go. 4.5 is the usual minimum for text, 3 for large text.</p>
        <table>
          <thead><tr><th>Place</th><th>Card on table</th><th>Row names</th><th>Weakest score colour</th></tr></thead>
          <tbody>{envs.map((e) => { const n = NUMBERS[e.id]; return <tr key={e.id}><th>{e.name}</th><td>{n.card.map((v) => v.toFixed(1)).join(' to ')}</td><td>{n.label[0].toFixed(1)}+</td><td>{n.coral[0].toFixed(1)}</td></tr>; })}</tbody>
        </table>
        <p>The suits are printed on the same cream card in every place, so they never change: spades 13, diamonds {NUMBERS.suits.diamonds}, hearts {NUMBERS.suits.hearts}, clubs {NUMBERS.suits.clubs}. Same with two colours.</p>
        <p>Words outside the table sit on a plain dark plate, never on the picture. Nothing moves behind cards. Nothing in a place reacts to the cards.</p>

        <h2>What it costs</h2>
        <ul>
          <li><b>Once, for all of them:</b> about 300 lines, so that the table and the showdown ask the place how to look. Solo, two hands, the standings and the podium would need it too. They are not in this test.</li>
          <li><b>Pictures:</b> none to download. Everything is drawn by code, so there are no new sprite files.</li>
          <li><b>Each place:</b> {FIRST.map(([id]) => `${named(id).name} ${NUMBERS[id].lines} lines, ${NUMBERS[id].kb} KB`).join('. ')}. The others are the same size.</li>
          <li><b>Drawing:</b> the room is painted once and kept. Each frame then copies it and adds the moving part: about 1 ms of code, 1.5 at most, on a computer slowed down four times. In that test, without a graphics chip, the new places ran at 12 or 13 frames a second and today's look at 14. Not yet measured on a real iPhone, but the next line measures yours.</li>
          <li><b>This device, now:</b> <Here /></li>
        </ul>

        <h2>Good to know</h2>
        <ul>
          <li>This runs the game's own table and showdown. You can drag the cards.</li>
          <li>Less motion stops everything in the room, not only slows it.</li>
          <li>The cat found its way into every new place, on tablets held sideways and computers. A phone has no room for it.</li>
          <li>The clock starts over before it runs out, and the showdown repeats. Only in this test.</li>
        </ul>
      </div>
    </div>
  );
}
