import { useEffect, useId, useState } from 'react';
import { S } from '../kit/sound.ts';
import { spriteUrl } from '../kit/sprites.ts';
import { RoomImg } from '../rooms/RoomImg.tsx';
import { changeSettings, useSettings } from '../settings.ts';
import { text } from '../text/index.ts';
import { Button, Dialog } from '../ui/index.ts';
import { gainOf, tellUpTo, untold, useExperience } from './store.ts';
import type { Earned, Unlock } from './xp.ts';
import './xp.css';

const t = text.xp;

interface XpProps {
  /** What this result is about. */
  earned: readonly (Earned | null)[];
  /** The result has been told. Until then the line keeps its place and says nothing. */
  shown?: boolean;
}

/** After a solo hand or run: what it gave and how far the next level is. Or, once, what it opened. */
export function XpLine({ earned, shown = true }: XpProps) {
  const news = useNews(shown), { level, into, of } = useExperience(), gain = gainOf(earned);
  const [open, setOpen] = useState(false);
  if (news.length) {
    const last = news.at(-1)!;
    return (
      <div className={`xp xp-news${shown ? '' : ' xp-hidden'}`}>
        <Look of={last} />
        <p><span className="quiet">{titleOf(news)}</span><span>{namesOf(news)}</span></p>
        {news.length > 1 ? <Button height={44} onClick={() => setOpen(true)}>{t.see}</Button> : <UseIt what={last} />}
        {shown && <p className="unseen" role="status">{titleOf(news)}: {namesOf(news)}</p>}
        {open && <News news={news} onClose={() => setOpen(false)} />}
      </div>
    );
  }
  return (
    <p className={`xp${shown && gain ? '' : ' xp-hidden'}`}>
      <b>{t.gain(gain)}</b><Bar part={into / of} /><span className="quiet">{t.toGo(level, of - into)}</span>
    </p>
  );
}

/** The same for the standings and the podium, where there is only a corner free. An unlock opens from there. */
export function XpCorner({ earned, shown = true }: XpProps) {
  const news = useNews(shown), { level, into, of } = useExperience(), gain = gainOf(earned);
  const [open, setOpen] = useState(false);
  if (!shown) return null;
  if (!news.length) return gain ? <p className="xp-corner"><b>{t.gain(gain)}</b><span className="quiet">{t.level(level)}</span><Bar part={into / of} /></p> : null;
  return (
    <>
      <button type="button" className="xp-corner xp-open" onClick={() => setOpen(true)} aria-label={`${titleOf(news)}: ${namesOf(news)}`}>
        <Look of={news.at(-1)!} /><span>{t.freshShort(...countsOf(news))}</span>
      </button>
      <p className="unseen" role="status">{titleOf(news)}: {namesOf(news)}</p>
      {open && <News news={news} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Everything that opened, big. With several, press one to pick it. One of each kind can be in use, so it stays open. */
function News({ news, onClose }: { news: Unlock[]; onClose(): void }) {
  const [picked, pick] = useState(news.at(-1)!), used = useUsed(picked), several = news.length > 1;
  return (
    <Dialog label={titleOf(news)} className="xp-dialog" onClose={onClose}>
      <p className="quiet">{titleOf(news)}</p>
      <div className={`xp-backs${several ? ' xp-several' : ''}`}>
        {news.map((u) => (several
          ? <button key={`${u.kind} ${u.id}`} type="button" aria-label={nameOf(u)} aria-pressed={u === picked} onClick={() => pick(u)}><Look of={u} /></button>
          : <Look key={u.id} of={u} />))}
      </div>
      <h2 className="title" aria-live="polite">{nameOf(picked)}</h2>
      <div className="buttons">
        <Button onClick={onClose}>{t.close}</Button>
        <Button look="gold" data-first disabled={used && several} onClick={() => { use(picked); if (!several) onClose(); }}>{used && several ? t.used : t.use}</Button>
      </div>
    </Dialog>
  );
}

/** Your level, how far the next one is, and in one line what it is for. */
export function LevelBar() {
  const { level, into, of } = useExperience(), id = useId();
  return (
    <div className="xp-level">
      <p id={id}><span>{t.level(level)}</span><span className="quiet">{t.outOf(into, of)}</span></p>
      <Bar part={into / of} />
      <p className="quiet">{t.how}</p>
    </div>
  );
}

/** The same in a few words, above what the levels open. */
export function LevelLine() {
  const { level, into, of } = useExperience();
  return <p className="xp-short quiet">{t.toGo(level, of - into)}</p>;
}

const Bar = ({ part }: { part: number }) => <span className="xp-bar" aria-hidden="true"><i style={{ width: `${Math.floor(part * 100)}%` }} /></span>;
const Look = ({ of: u }: { of: Unlock }) => (u.kind === 'room' ? <RoomImg room={u.id} className="xp-back" /> : <img className="xp-back" src={spriteUrl(`back-${u.id}`)} alt="" draggable={false} />);
const nameOf = (u: Unlock) => (u.kind === 'room' ? text.menus.settings.rooms[u.id] : text.menus.settings.backs[u.id]);
const namesOf = (news: Unlock[]) => news.map(nameOf).join(', ');
const countsOf = (news: Unlock[]): [backs: number, rooms: number] => { const rooms = news.filter((u) => u.kind === 'room').length; return [news.length - rooms, rooms]; };
const titleOf = (news: Unlock[]) => t.fresh(...countsOf(news));
const use = (u: Unlock) => changeSettings(u.kind === 'room' ? { room: u.id } : { back: u.id });
const useUsed = (u: Unlock) => useSettings()[u.kind] === u.id;

function UseIt({ what }: { what: Unlock }) {
  const used = useUsed(what);
  return <Button height={44} disabled={used} onClick={() => use(what)}>{used ? t.used : t.use}</Button>;
}

/** What has opened and was not shown yet. Shown once, wherever that is first, and it stays for as long as this is on screen. */
function useNews(shown: boolean): Unlock[] {
  const now = useExperience(), { level, told, toldRooms } = now;
  const [news, setNews] = useState(() => untold(now));
  useEffect(() => {
    const fresh = untold(now), more = fresh.filter((u) => !news.includes(u));
    if (more.length) setNews([...news, ...more]);
    if (!shown || Math.min(told, toldRooms) >= level) return;
    if (fresh.length) S.flip();
    tellUpTo(level);
  }, [shown, level, told, toldRooms]);
  return news;
}
