import '@fontsource/jacquard-24';
import '@fontsource/jersey-10';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../apps/web/src/base.css';
import { Stage } from '../../../apps/web/src/kit/stage.ts';
import { changeSettings, ROOM_IDS, useSettings } from '../../../apps/web/src/settings.ts';
import { ArrangeScreen } from '../../../apps/web/src/table/ArrangeScreen.tsx';
import { text } from '../../../apps/web/src/text/index.ts';
import { DEALS, deal } from './deals.js';
import { now } from './options.js';
import { NOTES, OPTIONS } from './words.js';
import './page.css';

changeSettings({ sound: false, music: false, vibration: false });

// The stage takes its size from the page's layout, so a shrunken computer still lays out as a computer. Its pixels match what the eye gets.
const eye = { scale: 1 }, stages = new Set();
Stage.prototype.resize = function () {
  stages.add(this);
  const w = this.canvas.offsetWidth, h = this.canvas.offsetHeight, dpr = Math.min(3, devicePixelRatio || 1) * eye.scale;
  if (!w || !h) return;
  const s = Math.min(w / this.design.w, h / this.design.h, this.design.max);
  this.W = w / s; this.H = h / s; this.scale = s * dpr;
  this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
  this.scene?.layout?.();
};
const { stop } = Stage.prototype;
Stage.prototype.stop = function () { stages.delete(this); stop.call(this); };

const SIZES = { phone: ['Phone', 393, 793], small: ['Small phone', 360, 640], short: ['Short phone', 375, 553], tablet: ['Tablet', 820, 1180], computer: ['Computer', 1280, 800] };
const WHO = { friends: 'With friends', alone: 'Alone', two: 'Two hands' };
const query = new URLSearchParams(location.search), CLOCK = 90;
const seat = (i, name, face, total, placed, set) => ({ seat: i, name, face, total, placed, set, connected: true, heldUntil: null, away: false, returning: false, ready: true });
const FRIENDS = [seat(1, 'Marina', 'marina', 22, 8, false), seat(2, 'Bia', 'bia', -5, 13, true), seat(3, 'Teo', 'teo', -31, 5, false)];
const RUN = { friends: null, alone: { done: [6, 14, 0], of: 10, total: 20, bestOne: 16, bestRun: 84 }, two: { done: [19], of: 5, total: 19, bestOne: 27, bestRun: null } };

function Table({ who, cards, take }) {
  const start = useMemo(() => deal(cards, who === 'two'), [cards, who]), [isSet, setIsSet] = useState(false), [deadline, setDeadline] = useState(() => Date.now() + 72_000);
  // The clock burns, but nobody loses here: it starts over before the last seconds.
  useEffect(() => { const id = setInterval(() => setDeadline((d) => (d - Date.now() < 14_000 ? Date.now() + 86_000 : d)), 500); return () => clearInterval(id); }, []);
  const friends = who === 'friends';
  return <ArrangeScreen dealId={`${who}-${cards}-${take}`} {...start} clock={CLOCK} deadline={friends ? deadline : null} isSet={isSet} others={friends ? FRIENDS : []} me={{ name: 'You', face: 'you', total: 14 }}
    heading={friends ? 'Round 4 of 10' : who === 'two' ? 'Round 2 of 5' : 'Hand 4 of 10'} {...(friends ? { onEdit: () => setIsSet(false) } : { run: RUN[who] })}
    onArrange={() => {}} onSet={() => { if (friends) setIsSet(true); else { setIsSet(true); setTimeout(() => setIsSet(false), 700); } }} onMenu={() => {}} />;
}

const Pick = ({ on, children, ...rest }) => <button type="button" aria-pressed={on} {...rest}>{children}</button>;
const Row = ({ label, of, value, set, cols }) => (
  <div className="set">
    <h2>{label}</h2>
    <div className="row" role="group" aria-label={label} style={cols ? { gridTemplateColumns: `repeat(${cols}, 1fr)` } : undefined}>{Object.entries(of).map(([k, v]) => <Pick key={k} on={value === k} onClick={() => set(k)}>{v}</Pick>)}</div>
  </div>
);

function Page() {
  const [option, setOption] = useState(() => (/^#[abc]$/.test(location.hash) ? location.hash[1] : query.get('option') ?? 'a')), [when, setWhen] = useState(query.get('when') ?? 'made'), [high, setHigh] = useState('yes'), [words, setWords] = useState(query.get('words') ?? 'short');
  const [who, setWho] = useState(query.get('who') ?? 'friends'), [cards, setCards] = useState(query.get('cards') ?? 'going'), [take, setTake] = useState(0);
  const small = Math.min(innerWidth, innerHeight) < 600 || innerWidth < 900, bare = query.has('bare');
  const [size, setSize] = useState('phone'), [more, setMore] = useState(false), [area, setArea] = useState(null), { room } = useSettings(), view = useRef(null);
  Object.assign(now, { option, when, high: high === 'yes', words });
  useLayoutEffect(() => { for (const s of stages) s.resize(); }, [option]);
  useEffect(() => { try { history.replaceState(null, '', `#${option}`); } catch { /* a sandboxed page may not */ } }, [option]);
  useEffect(() => { const go = () => { if (/^#[abc]$/.test(location.hash)) setOption(location.hash[1]); }; addEventListener('hashchange', go); return () => removeEventListener('hashchange', go); }, []);
  useLayoutEffect(() => {
    const see = () => { const e = view.current; if (e) setArea({ w: e.clientWidth, h: e.clientHeight }); }, o = new ResizeObserver(see);
    o.observe(view.current); see();
    return () => o.disconnect();
  }, []);
  Object.assign(window, { look: { stages, setOption, setWhen, setHigh, setWords, setWho, setCards, setSize, changeSettings } });
  // On a phone the game has the screen it gets. On a computer it is shown at the size of the device picked.
  const own = small || bare, [w, h] = own ? [area?.w, area?.h] : SIZES[size].slice(1), fit = own || !area ? 1 : Math.min(1, area.w / w, area.h / h);
  useLayoutEffect(() => { eye.scale = fit; for (const s of stages) s.resize(); }, [fit]);
  const at = OPTIONS[option] ?? OPTIONS.a;
  const about = (
    <div className="about">
      <h2>{at.name}</h2>
      <p>{at.what}</p>
      <p><b>Good.</b> {at.good}</p>
      <p><b>Cost.</b> {at.cost}</p>
      {at.pick && <p className="pick">{at.pick}</p>}
    </div>
  );
  const options = <div className="row options" role="group" aria-label="Option">{Object.entries(OPTIONS).map(([k, o]) => <Pick key={k} on={option === k} onClick={() => setOption(k)}><b>{k.toUpperCase()}</b> {o.short}</Pick>)}</div>;
  const timing = <Row label="When a name appears" of={{ made: 'As soon as it is made', full: 'When the row is full' }} value={when} set={setWhen} />;
  const rest = (
    <>
      <Row label="A full row with nothing in it" of={{ yes: '“High card”', no: 'Nothing' }} value={high} set={setHigh} />
      <Row label="Words" of={{ short: 'Pair', long: 'Pair of kings' }} value={words} set={setWords} />
      <Row label="Game" of={WHO} value={who} set={setWho} />
      <Row label="Cards" of={Object.fromEntries(Object.entries(DEALS).map(([k, d]) => [k, d[0]]))} value={cards} cols={2} set={(k) => { setCards(k); setTake(take + 1); }} />
      <Row label="Place" of={text.menus.settings?.rooms ?? Object.fromEntries(ROOM_IDS.map((r) => [r, r]))} value={room} cols={2} set={(r) => changeSettings({ room: r })} />
    </>
  );
  const notes = <div className="notes">{NOTES.map(([title, say]) => <section key={title}><h2>{title}</h2><p>{say}</p></section>)}</div>;
  const table = (
    <div className="view" ref={view}>
      {area && <div className="holder" style={{ width: w * fit, height: h * fit }}><div className="device" style={{ width: w, height: h, transform: fit === 1 ? undefined : `scale(${fit})` }}><Table key={`${who}-${cards}-${take}`} {...{ who, cards, take }} /></div></div>}
    </div>
  );
  if (bare) return <div className="bare">{table}</div>;
  if (small) return (
    <div className="hand">
      <nav>
        <div className="row" role="group" aria-label="Option">{Object.keys(OPTIONS).map((k) => <Pick key={k} on={option === k} aria-label={OPTIONS[k].name} onClick={() => setOption(k)}>{k.toUpperCase()}</Pick>)}</div>
        <button type="button" onClick={() => setWhen(when === 'made' ? 'full' : 'made')} aria-label="Change when a name appears"><small>Names</small>{when === 'made' ? 'as made' : 'full row'}</button>
        <button type="button" onClick={() => setMore(true)}>More</button>
      </nav>
      {table}
      {more && <div className="sheet"><div><button type="button" className="shut" onClick={() => setMore(false)}>Back to the table</button>{options}{about}{timing}{rest}{notes}</div></div>}
    </div>
  );
  return (
    <div className="page">
      {table}
      <aside>
        <h1>What did I make?</h1>
        {options}{about}{timing}
        <Row label="Screen" of={Object.fromEntries(Object.entries(SIZES).map(([k, [v]]) => [k, v]))} value={size} set={setSize} />
        {rest}{notes}
      </aside>
    </div>
  );
}
createRoot(document.getElementById('root')).render(<Page />);
