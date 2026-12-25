/** Still pictures of three ways to arrange Settings, made of the game's own parts. #<option>-<screen>. Nothing here works when pressed. */
import '@fontsource/jacquard-24';
import '@fontsource/jersey-10';
import { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import '../../apps/web/src/base.css';
import '../../apps/web/src/ui/ui.css';
import '../../apps/web/src/screens/screens.css';
import { Back, Forward } from '../../apps/web/src/art/icons.tsx';
import { spriteUrl } from '../../apps/web/src/kit/sprites.ts';
import { drawRoom, drawTable } from '../../apps/web/src/rooms/draw.ts';
import { RoomImg } from '../../apps/web/src/rooms/RoomImg.tsx';
import { Clock } from '../../apps/web/src/screens/GameMenu.tsx';
import { Home } from '../../apps/web/src/screens/Home.tsx';
import { usePlayer } from '../../apps/web/src/screens/player.ts';
import { SettingsPage, SettingsPanels } from '../../apps/web/src/screens/SettingsPage.tsx';
import { useSettings } from '../../apps/web/src/settings.ts';
import { PlayerCode } from '../../apps/web/src/sync/PlayerCode.tsx';
import { text } from '../../apps/web/src/text/index.ts';
import { Button, CardImg, Dialog, FaceImg, SuitImg, Switch, useWide } from '../../apps/web/src/ui/index.ts';
import { useExperience } from '../../apps/web/src/xp/store.ts';
import { LevelBar } from '../../apps/web/src/xp/XpLine.tsx';
import { UNLOCKS } from '../../apps/web/src/xp/xp.ts';
import './screens.css';

const t = text.menus.settings, no = () => {};
const Flag = ({ name }) => <Switch label={t[name][0]} say={t[name][1]} on={useSettings()[name]} onFlip={no} />;
const Head = ({ title, back = 'Back', children }) => <header className="m-head"><span className="back"><Back />{back}</span><h1 className="title">{title}</h1><span className="m-side">{children}</span></header>;
const Me = () => { const me = usePlayer(); return <div className="settings-me"><span className="rim gold"><FaceImg face={me.face} size={3} /></span><div><div className="bigger">{me.name}</div><div className="quiet">{t.nameAndFace}</div></div><Button height={44}>{t.change}</Button></div>; };
const Suits = () => <div className="suits">{['s', 'h', 'c', 'd'].map((s) => <SuitImg key={s} suit={s} />)}</div>;

/** Card backs or places. In a game only the open ones. */
function Looks({ kind, game }) {
  const { level } = useExperience(), at = useSettings()[kind], names = kind === 'back' ? t.backs : t.rooms;
  return (
    <div className={`backs ${kind === 'room' ? 'places' : ''}`}><div className="backs-all">
      {UNLOCKS.filter((u) => u.kind === kind && (!game || u.level <= level)).map((u) => (
        <label key={u.id} className={u.level <= level ? '' : 'locked'}>
          <input type="radio" readOnly checked={u.id === at} />
          {kind === 'back' ? <img src={spriteUrl(`back-${u.id}`)} width={76} height={112} alt="" /> : <RoomImg room={u.id} />}
          <span>{u.level <= level ? names[u.id] : text.xp.level(u.level)}</span>
        </label>
      ))}
    </div></div>
  );
}
const Sounds = () => <><Flag name="music" /><Flag name="sound" /><Flag name="vibration" /><Flag name="lessMotion" /></>;
const Level = () => { const { level, into, of } = useExperience(); return <p className="quiet m-short">{text.xp.toGo(level, of - into)}</p>; };
const Cards = ({ game }) => <>{!game && <Level />}<Looks kind="back" game={game} /><hr /><div className="m-colours"><Flag name="fourColours" /><Suits /></div></>;
const Places = ({ game }) => <>{!game && <Level />}<Looks kind="room" game={game} /></>;
const You = () => <><Me /><hr /><PlayerCode /></>;

// ---- A. Tabs
const Tabs = ({ on, all = ['Cards', 'Places', 'Sound', 'You'] }) => <div className="m-tabs">{all.map((n) => <span key={n} aria-current={n === on || undefined}>{n}</span>)}</div>;
const A = ({ on }) => <main className="sheet settings m"><Head title={t.title} /><Tabs on={on} /><section className="panel m-body">{{ Cards: <Cards />, Places: <Places />, Sound: <Sounds />, You: <><You /><LevelBar /></> }[on]}</section></main>;

// ---- B. A short list, then a page
function List({ on, game }) {
  const me = usePlayer(), s = useSettings();
  const row = (id, pic, name, say) => <div className="m-row" key={id} aria-current={id === on || undefined}><span className="m-pic">{pic}</span><span><span className="big">{name}</span><span className="quiet">{say}</span></span><Forward /></div>;
  return (
    <div className="m-list">
      {!game && row('you', <FaceImg face={me.face} size={2} />, me.name, 'Name, face, other devices')}
      {row('cards', <img src={spriteUrl(`back-${s.back}`)} width={38} height={56} alt="" />, 'Cards', `${t.backs[s.back]}, ${s.fourColours ? 'four' : 'two'} colours`)}
      {row('place', <RoomImg room={s.room} />, t.room, t.rooms[s.room])}
      {row('sound', <span className="m-note">♪</span>, 'Sound and motion', 'Music on, card sounds on')}
    </div>
  );
}
const PAGES = { cards: ['Cards', Cards], place: ['Place', Places], sound: ['Sound and motion', Sounds], you: ['You', You] };
function B({ on }) {
  const wide = useWide(), Body = on && PAGES[on][1];
  if (wide) return <main className="sheet settings m"><Head title={t.title} /><div className="m-two"><div><List on={on} /><LevelBar /></div><section className="panel m-body"><Body /></section></div></main>;
  if (on) return <main className="sheet settings m"><Head title={PAGES[on][0]} back="Settings" /><section className="panel m-body"><Body /></section></main>;
  return <main className="sheet settings m"><Head title={t.title} /><List /><div className="m-level"><LevelBar /></div></main>;
}

// ---- C. Looks, a place of their own
function Preview({ w, h }) {
  const box = useRef(null), s = useSettings();
  useLayoutEffect(() => {
    const c = box.current, W = w * 2, H = h * 2, stage = { canvas: c, W, H, g: c.getContext('2d') };
    drawRoom(stage, { kind: 'wide', table: { x: W * 0.13, y: 84, w: W * 0.74, h: H - 60 }, bar: H, open: true });
    drawTable(stage, { x: W * 0.13, y: 84, w: W * 0.74, h: H - 60 }, 0, false, true);
  }, [w, h]);
  const back = <img className="m-back" src={spriteUrl(`back-${s.back}`)} width={57} height={84} alt="" />;
  return <div className="m-preview" style={{ width: w, height: h }}><canvas ref={box} width={w * 2} height={h * 2} style={{ width: w, height: h }} /><div>{back}{back}<CardImg card="Ah" size={1.5} /><CardImg card="Kd" size={1.5} /></div></div>;
}
function LooksPage({ game }) {
  const wide = useWide(), s = useSettings(), { level, into, of } = useExperience();
  const body = <><h2><span className="quiet">{t.back}</span> {t.backs[s.back]}</h2><Looks kind="back" game={game} /><h2><span className="quiet">{t.room}</span> {t.rooms[s.room]}</h2><Looks kind="room" game={game} /></>;
  const how = <p className="quiet m-how">{text.xp.how}</p>;
  if (game) return <div className="settings m-looks"><Preview w={329} h={176} />{body}</div>;
  return <main className="sheet settings m m-looks"><Head title="Looks">{text.xp.toGo(level, of - into)}</Head>{wide ? <div className="m-two"><div><Preview w={560} h={400} />{how}</div><section className="panel m-body">{body}</section></div> : <><Preview w={393} h={200} />{body}{how}</>}</main>;
}
const CSettings = () => <main className="sheet settings m m-c"><Head title={t.title} /><div className="m-split"><section className="panel m-body"><You /></section><section className="panel m-body"><Sounds /><Flag name="fourColours" /></section></div></main>;
/** Today's Home with one more link. */
function CHome() {
  const box = useRef(null);
  useLayoutEffect(() => { const id = setInterval(() => { const all = box.current.querySelector('.home-small'); if (!all || all.children.length > 2) return; const a = all.children[1].cloneNode(); a.textContent = 'Looks'; all.insertBefore(a, all.children[1]); }, 50); return () => clearInterval(id); }, []);
  return <div ref={box} className="fill m-home"><Home /></div>;
}

// ---- During a game: no level, only what is open
const Over = ({ children, title, menu }) => <Dialog label="" className={menu ? 'menu' : 'wide'} onClose={no}><Clock deadline={Date.now() + 72_400} />{title && <div className="menu-head"><h2 className="title">{title}</h2><Button height={44}>Close</Button></div>}{children}</Dialog>;
const SCREENS = {
  'today': () => <SettingsPage />, 'today-home': () => <Home />,
  'today-game': () => <Over title={t.title}><div className="settings"><SettingsPanels /></div></Over>,
  'a-cards': () => <A on="Cards" />, 'a-places': () => <A on="Places" />, 'a-sound': () => <A on="Sound" />, 'a-you': () => <A on="You" />,
  'a-game': () => <Over title={t.title}><div className="settings m"><Tabs on="Cards" all={['Cards', 'Places', 'Sound']} /><section className="panel m-body"><Cards game /></section></div></Over>,
  'b-list': () => <B />, 'b-cards': () => <B on="cards" />, 'b-place': () => <B on="place" />, 'b-you': () => <B on="you" />,
  'b-game': () => <Over title={t.title}><div className="settings m"><List game /></div></Over>,
  'c-home': () => <CHome />, 'c-looks': () => <LooksPage />, 'c-settings': () => <CSettings />,
  'c-game': () => <Over title="Looks"><LooksPage game /></Over>,
  'c-menu': () => <Over menu><h2 className="quiet">Round 4 of 10</h2><Button look="gold">Go on</Button><Button>Points guide</Button><Button>Looks</Button><Button>Settings</Button><Button>Leave the table</Button></Over>,
};
const Screen = SCREENS[location.hash.slice(1)];
createRoot(document.getElementById('root')).render(<div className="app less-motion">{Screen ? <Screen /> : Object.keys(SCREENS).join(', ')}</div>);
