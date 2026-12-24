import '@fontsource/jacquard-24';
import '@fontsource/jersey-10';
import { settle } from '@scoop/rules';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../apps/web/src/base.css';
import { Stage } from '../../../apps/web/src/kit/stage.ts';
import { changeSettings, systemWantsLessMotion, useSettings } from '../../../apps/web/src/settings.ts';
import { ArrangeScreen } from '../../../apps/web/src/table/ArrangeScreen.tsx';
import { ShowdownScreen } from '../../../apps/web/src/show/ShowdownScreen.tsx';
import { ENVS } from './envs.js';
import { Notes } from './Notes.jsx';
import { contrast } from './paint.js';
import { cost, now, surfaceOf } from './room.js';
import './page.css';

changeSettings({ sound: false, music: false, vibration: false });
now.env = ENVS.find((e) => `#${e.id}` === location.hash) ?? ENVS[0];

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

const SIZES = { phone: ['Phone', 390, 844], tablet: ['Tablet', 820, 1180], computer: ['Computer', 1280, 800] };
const STATES = { arrange: 'Arranging', wait: 'Waiting', show: 'Showdown' };

// ---------- the same round everywhere, so only the place changes
const DEALT = 'As Jh 8h 6h 3h 5c 6d 7s Qs Qd 9d 8c 4c'.split(' '), CLOCK = 90;
const seat = (i, name, face, total, placed, set) => ({ seat: i, name, face, total, placed, set, connected: true, heldUntil: null, away: false, returning: false, ready: true });
const others = [seat(1, 'Marina', 'marina', 22, 8, false), seat(2, 'Bia', 'bia', -5, 13, true), seat(3, 'Teo', 'teo', -31, 5, false)];
const spots = (list) => Array.from({ length: 13 }, (_, i) => list[i] ?? null);
const SOME = spots([, , , '5c', '6d', '7s', , , 'As', 'Jh', '8h', '6h', '3h']), FULL = spots(['Qs', 'Qd', '9d', '5c', '6d', '7s', '8c', '4c', 'As', 'Jh', '8h', '6h', '3h']);
const HANDS = ['Qs Qd 4c | 5c 6d 7s 8c 9d | Ah Jh 9h 6h 3h', '3d 3c Ad | 5h 6s 7d 8s 9s | Qh Th 8h 7h 2h', 'As 9c 4s | Js Jd 5s 5d Tc | Ks Kd Kc 2s 2d', 'Kh 8d 4d | Ac Qc Jc 7c 2c | Ts Td 4h 3s 6c'];
const entries = HANDS.map((h) => ({ status: 'played', rows: h.split(' | ').map((r) => r.split(' ')) })), before = [14, -5, 22, -31], result = settle(entries, { bonuses: true });
const SHOWDOWN = {
  showdown: { seats: [0, 1, 2, 3], rows: entries.map((e) => e.rows), result, before },
  seats: [['You', 'you'], ['Bia', 'bia'], ['Marina', 'marina'], ['Teo', 'teo']].map(([name, face], i) => ({ ...seat(i, name, face, before[i] + result.players[i].points, 13, true) })),
};

function Table({ state, setState }) {
  const [boards, setBoards] = useState([SOME]), [deadline, setDeadline] = useState(() => Date.now() + 72_000), isSet = state === 'wait';
  // The clock burns, but nobody loses here: it starts over before the last seconds.
  useEffect(() => { const id = setInterval(() => setDeadline((d) => (d - Date.now() < 14_000 ? Date.now() + 86_000 : d)), 500); return () => clearInterval(id); }, []);
  const start = isSet ? [FULL] : boards;
  return <ArrangeScreen dealId="look" dealt={DEALT} clock={CLOCK} deadline={deadline} isSet={isSet} others={others} boards={start} me={{ name: 'You', face: 'you', total: 14 }} heading="Round 4 of 10"
    onArrange={(b) => setBoards(b)} onSet={() => setState('wait')} onEdit={() => setState('arrange')} onMenu={() => {}} />;
}
function Showing() {
  const [take, again] = useState(0);
  return <ShowdownScreen key={take} {...SHOWDOWN} you={0} onDone={() => setTimeout(() => again((n) => n + 1), 1200)} />;
}

function Device({ size, zoom, state, setState, area, bare }) {
  const [w, h] = bare ? [area.w, area.h] : SIZES[size].slice(1), fit = bare ? 1 : zoom ? 1 : Math.min(1, area.w / w, area.h / h);
  useLayoutEffect(() => { eye.scale = fit; for (const s of stages) s.resize(); }, [fit]);
  return (
    <div className="holder" style={{ width: w * fit, height: h * fit }}>
      <div className="device" data-bare={bare || undefined} style={{ width: w, height: h, transform: fit === 1 ? undefined : `scale(${fit})` }}>
        {state === 'show' ? <Showing /> : <Table key={state === 'wait' ? 'w' : 'a'} {...{ state, setState }} />}
      </div>
      {zoom && !bare && <div className="glass" />}
    </div>
  );
}

const Pick = ({ on, children, ...rest }) => <button type="button" aria-pressed={on} {...rest}>{children}</button>;

function Page() {
  const query = useMemo(() => new URLSearchParams(location.search), []);
  const [env, setEnv] = useState(now.env), [size, setSize] = useState(() => (innerWidth > 900 ? 'computer' : 'phone')), [state, setState] = useState(query.get('state') ?? 'arrange');
  const [zoom, setZoom] = useState(false), [bare, setBare] = useState(query.has('bare') || Math.min(innerWidth, innerHeight) < 600), [notes, setNotes] = useState(false), [area, setArea] = useState(null);
  const { lessMotion, fourColours } = useSettings(), box = useRef(null), at = ENVS.indexOf(env);
  now.env = env;
  const go = (e) => { setEnv(e); try { history.replaceState(null, '', `#${e.id}`); } catch { /* a sandboxed page may not */ } };
  const step = (n) => go(ENVS[(at + n + ENVS.length) % ENVS.length]);
  useEffect(() => { document.documentElement.dataset.env = env.id; box.current?.querySelector('.names [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [env]);
  useEffect(() => {
    const hash = () => { const e = ENVS.find((x) => `#${x.id}` === location.hash); if (e) setEnv(e); };
    const key = (e) => { if (e.target.closest?.('.device, .notes')) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); if (e.key === 'Escape') { setBare(false); setNotes(false); } };
    addEventListener('hashchange', hash); addEventListener('keydown', key);
    return () => { removeEventListener('hashchange', hash); removeEventListener('keydown', key); };
  });
  const view = useRef(null);
  useLayoutEffect(() => {
    const see = () => { const e = view.current; if (e) setArea({ w: e.clientWidth, h: e.clientHeight }); };
    const o = new ResizeObserver(see);
    o.observe(view.current); see();
    return () => o.disconnect();
  }, [bare]);
  Object.assign(window, { look: { contrast, surfaceOf, ENVS, cost, go: (id) => go(ENVS.find((e) => e.id === id)), setState, setSize, setBare, changeSettings, stages, eye } });
  const show = area && <Device {...{ size, zoom, state, setState, area, bare }} />;

  if (bare) return (
    <div className="bare">
      <nav hidden={query.has('bare')}>
        <button type="button" aria-label="Previous place" onClick={() => step(-1)}>‹</button><b>{env.name}</b><button type="button" aria-label="Next place" onClick={() => step(1)}>›</button>
        <button type="button" onClick={() => setBare(false)}>More</button>
        <div className="row" role="group" aria-label="Moment">{Object.entries(STATES).map(([k, v]) => <Pick key={k} on={state === k} onClick={() => setState(k)}>{v}</Pick>)}</div>
      </nav>
      <div className="view" ref={view}>{show}</div>
    </div>
  );
  return (
    <div className="page" ref={box}>
      <div className="view" ref={view} data-zoom={zoom || undefined}>{show}</div>
      <aside>
        <header>
          <div><h1>{env.name}{env.now && <small> today</small>}</h1><p>{env.mood}</p></div>
          <button type="button" aria-label="Previous place" onClick={() => step(-1)}>‹</button>
          <button type="button" aria-label="Next place" onClick={() => step(1)}>›</button>
        </header>
        <div className="names">{ENVS.map((e) => <Pick key={e.id} on={e === env} onClick={() => go(e)} style={{ '--felt-here': e.tone.base, '--rim': e.rail?.[0] ?? '#a35a2a' }}><i />{e.name}</Pick>)}</div>
        <div className="row" role="group" aria-label="Moment">{Object.entries(STATES).map(([k, v]) => <Pick key={k} on={state === k} onClick={() => setState(k)}>{v}</Pick>)}</div>
        <div className="row four" role="group" aria-label="Screen">
          {Object.entries(SIZES).map(([k, [v]]) => <Pick key={k} on={size === k} onClick={() => { setSize(k); setZoom(false); }}>{v}</Pick>)}
          <Pick on={zoom} onClick={() => setZoom(!zoom)}>Real size</Pick>
        </div>
        <div className="row four">
          <Pick on={lessMotion} disabled={systemWantsLessMotion} onClick={() => changeSettings({ lessMotion: !lessMotion })}>Less motion</Pick>
          <Pick on={fourColours} onClick={() => changeSettings({ fourColours: !fourColours })}>4 colours</Pick>
          <button type="button" onClick={() => setBare(true)}>Full screen</button>
          <button type="button" onClick={() => setNotes(true)}>Notes</button>
        </div>
        <div className="about"><p>{env.where}</p><p>{env.moves}</p></div>
      </aside>
      {notes && <Notes envs={ENVS} close={() => setNotes(false)} go={(e) => { go(e); setNotes(false); }} />}
    </div>
  );
}
createRoot(document.getElementById('root')).render(<Page />);
