/** Still pictures of three ways to choose a game in Play alone, made of the game's own parts. #<option>-<screen>. Nothing here works when pressed. */
import '@fontsource/jacquard-24';
import '@fontsource/jersey-10';
import { createRoot } from 'react-dom/client';
import { parseCards } from 'poker-hands';
import '../../apps/web/src/base.css';
import '../../apps/web/src/ui/ui.css';
import '../../apps/web/src/screens/screens.css';
import { Back, Close, Forward } from '../../apps/web/src/art/icons.tsx';
import { spriteUrl } from '../../apps/web/src/kit/sprites.ts';
import { Button, CardImg, Choice } from '../../apps/web/src/ui/index.ts';
import './screens.css';

const no = () => {};
const SAY = { one: 'All your cards at once.', two: 'Two boards at the same time.', open: 'A few at a time. Once set, they stay.', closed: 'All your cards at once. One hand or two.' };
const NAME = { one: 'One hand', two: 'Two hands', open: 'Open face', closed: 'Closed face' };
const LONG = { one: '10 hands in a run.', two: '5 rounds in a run.', open: '10 hands in a run.' };

/** What each game looks like: a full row, two rows, a row still being filled. */
function Pic({ game, size = 1, special = false, small = false }) {
  const row = (cards) => parseCards(cards).map((c) => <CardImg key={c} card={c} size={size} />);
  const spots = (n) => Array.from({ length: n }, (_, i) => <i key={i} className="spot" style={{ width: 42 * size, height: 62 * size }} />);
  const pair = special && <span className="special-pair">{(game === 'open' ? ['slip', 'rewind'] : ['look', 'change']).map((n) => <img key={n} src={spriteUrl(`special-${n}`)} alt="" />)}</span>;
  return (
    <div className="pic">
      {game === 'two' ? <><span className="set">{row('Kc Ks Kd')}</span><span className="set">{row('9d 8c 7s')}</span></>
        : game === 'open' ? <>{row('9d 8c')}{spots(special || small ? 1 : 3)}</>
          : row(special ? 'Ks Qh 8d' : small ? 'Ks Qh 8d' : 'Ks Qh 8d Jc Ah')}
      {pair}
    </div>
  );
}
/** The names of the games are in the plain letters: an O in the big ones reads as a V. */
const Head = ({ title, back = 'Back', plain }) => <header className="c-head"><span className="back"><Back />{back}</span><h1 className={plain ? 'name' : 'title'}>{title}</h1></header>;
const How = () => <a className="how-link">How it works</a>;
const Cards = ({ value = 15, say = true }) => (
  <div className="ask">
    <Choice label="Cards for each hand" value={value} options={[13, 15, 17].map((n) => ({ value: n, label: String(n) }))} onPick={no} />
    {say && <p className="quiet">{value === 13 ? 'You place all 13.' : `You place 13 and leave ${value - 13} out.`}</p>}
  </div>
);
const Kind = ({ special = false, say = true }) => (
  <div className="ask kind">
    <Choice label="Kind of run" value={special} options={[{ value: false, label: 'Plain' }, { value: true, label: 'Special cards' }]} onPick={no} />
    {say && <p className="quiet">{special ? 'Win cards on the way. Each works once.' : 'Just the deck.'}</p>}
  </div>
);
const Best = ({ of }) => <dl className="best">{of.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
const ONE = [['Best hand', 38], ['Best run', 84]], OPEN = [['Best hand', 24], ['Best run', 88]];
const Start = ({ children = 'Start a run' }) => <Button look="gold" height={60}>{children}</Button>;
/** The big gold button that says which game it is about. */
const Again = ({ label, what }) => <Button look="gold" height={64} className="again"><span><b>{label}</b><small>{what}</small></span></Button>;
const Reset = () => <button type="button" className="reset-records">Reset solo records</button>;
const Sheet = ({ children, k }) => <main className={`sheet choose ${k}`}>{children}</main>;

// ---- A: three games, each with a page of its own
const Tile = ({ game, run }) => (
  <section className="tile"><Pic game={game} /><div className="tile-foot"><div><h2>{NAME[game]}</h2><p className="pink">{SAY[game]}</p>{run && <p className="gold-text">{run}</p>}</div><Forward /></div></section>
);
const APick = ({ runs = {}, children }) => <Sheet k="a"><Head title="Play alone" /><div className="tiles">{['one', 'two', 'open'].map((g) => <Tile key={g} game={g} run={runs[g]} />)}</div><Reset /><footer className="end">{children}</footer></Sheet>;
const AGame = ({ game, special, best, children }) => (
  <Sheet k="a"><Head title={NAME[game]} back="Games" plain />
    <section className="felt"><Pic game={game} size={1.5} special={special} /><p className="pink">{SAY[game]} {LONG[game]} {game === 'open' && <How />}</p></section>
    <div className="asks">{children}</div>
    <footer className="end"><Best of={best} /><Start /></footer>
  </Sheet>
);

// ---- B: one page, the picked game opens where it stands
const Shut = ({ game, run }) => <section className="shut"><div><h2>{NAME[game]}</h2><p className={run ? 'gold-text' : 'quiet'}>{run ?? SAY[game]}</p></div><Forward /></section>;
const Opened = ({ game, best, start, children }) => (
  <section className="opened">
    <div className="opened-words"><div><h2>{NAME[game]}</h2><p className="pink">{game === 'open' ? <>A few at a time.<br />Once set, they stay.<br /></> : SAY[game]} {game === 'open' && <How />}</p></div><Pic game={game} small /></div>
    {children}<Best of={best} /><Start>{start}</Start></section>
);
const BPage = ({ children }) => <Sheet k="b"><Head title="Play alone" /><div className="stack">{children}</div><Reset /></Sheet>;

// ---- C: two doors, and a sheet from below
const Door = ({ game, run }) => (
  <section className="tile door"><Pic game={game === 'closed' ? 'one' : 'open'} size={1.5} /><div className="tile-foot"><div><h2>{NAME[game]}</h2><p className="pink">{SAY[game]}</p>{run && <p className="gold-text">{run}</p>}</div><Forward /></div></section>
);
const CPick = ({ runs = {}, children }) => <Sheet k="c"><Head title="Play alone" /><div className="tiles"><Door game="closed" run={runs.closed} /><Door game="open" run={runs.open} /></div><Reset /><footer className="end">{children}</footer></Sheet>;
const CSheet = ({ game, best, children }) => (
  <><CPick><Again label="Same again" what="One hand, 15 cards" /></CPick><div className="dim" />
    <section className="rise"><header><h2>{NAME[game]}</h2><span className="shut-x"><Close /></span></header>
      {game === 'open' && <p className="pink">{SAY.open} <How /></p>}
      {children}<Best of={best} /><Start /></section></>
);

const SCREENS = {
  'a-1': () => <APick><Again label="Same again" what="One hand, 15 cards" /></APick>,
  'a-2': () => <AGame game="one" best={ONE}><Cards /><Kind /></AGame>,
  'a-3': () => <AGame game="open" special best={OPEN}><Kind special /></AGame>,
  'a-4': () => <APick runs={{ one: '17 cards: hand 3/10' }}><Again label="Carry on" what="Open face, special cards. Hand 6/10" /></APick>,
  'b-1': () => <BPage><Shut game="one" /><Shut game="two" /><Shut game="open" /></BPage>,
  'b-2': () => <BPage><Opened game="one" best={ONE}><Cards /><Kind /></Opened><Shut game="two" /><Shut game="open" /></BPage>,
  'b-3': () => <BPage><Shut game="one" /><Shut game="two" /><Opened game="open" best={OPEN}><Kind special /></Opened></BPage>,
  'b-4': () => <BPage><Opened game="one" best={ONE} start="Carry on, hand 6/10"><Cards /><Kind /></Opened><Shut game="two" /><Shut game="open" run="Special cards, hand 3/10" /></BPage>,
  'c-1': () => <CPick><Again label="Same again" what="One hand, 15 cards" /></CPick>,
  'c-2': () => <CSheet game="closed" best={ONE}><div className="ask"><Choice label="Hands at a time" value={1} options={[{ value: 1, label: 'One' }, { value: 2, label: 'Two' }]} onPick={no} /></div><Cards /><Kind /></CSheet>,
  'c-3': () => <CSheet game="open" best={OPEN}><Kind special /></CSheet>,
  'c-4': () => <CPick runs={{ closed: 'One hand, 17 cards: hand 3/10' }}><Again label="Carry on" what="Open face, special cards. Hand 6/10" /></CPick>,
};
/** An iPhone's own parts, so that it shows what they cover. */
const Phone = () => <div className="iphone"><b>14:06</b><i /><u /></div>;
const at = location.hash.slice(1);
createRoot(document.getElementById('root')).render(<div className="app">{SCREENS[at]()}{innerHeight > 800 && innerWidth < 600 && <Phone />}</div>);
