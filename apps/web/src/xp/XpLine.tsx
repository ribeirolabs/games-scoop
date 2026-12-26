import { useEffect, useId, useMemo, useState } from 'react';
import { S } from '../kit/sound.ts';
import { spriteUrl } from '../kit/sprites.ts';
import { RoomImg } from '../rooms/RoomImg.tsx';
import { changeSettings, useSettings } from '../settings.ts';
import { text } from '../text/index.ts';
import { Button, Dialog } from '../ui/index.ts';
import { framesOf, still, type Frame } from './fill.ts';
import { gainOf, tellUpTo, untold, useExperience } from './store.ts';
import { useGain } from './useGain.ts';
import { levelOf, type Earned, type Unlock } from './xp.ts';
import './xp.css';

const t = text.xp;

interface XpProps {
  /** What this result is about. */
  earned: readonly (Earned | null)[];
  /** The result has been told. Until then the line keeps its place and says nothing. */
  shown?: boolean;
}
/** The points stand there for a moment before the bar moves. Longer where more is still landing. */
const LINE = 400, CORNER = 700;

/** After a solo hand or run: what it gave and how far the next level is. Then, once, what it opened. `run` adds up what was shown before. */
export function XpLine({ earned, shown = true, run = false }: XpProps & { run?: boolean }) {
  const { frame, fresh, filling, settled } = useGain(run ? NONE : earned, shown, LINE), news = useNews(settled);
  const all = gainOf(earned), says = fresh ? t.gain(filling ? frame.xp - fresh.from : fresh.gain) : run ? t.run(all) : t.gain(all);
  // Every word it will say, so that it is as wide as the widest from the start and nothing moves while it counts.
  const from = fresh?.from, to = fresh ? fresh.from + fresh.gain : undefined;
  const frames = useMemo(() => (from === undefined || to === undefined ? [] : [still(from), ...framesOf(from, to)]), [from, to]);
  const [open, setOpen] = useState(false), last = news.at(-1), opened = last && settled, line = shown && !opened && !!(fresh || all);
  return (
    <div className={`xp${last ? ' xp-news' : ''}${opened ? '' : ' xp-hidden'}`}>
      {/* It has its place from the start, so the page does not move when it comes. */}
      {last && (
        <>
          <Look of={last} />
          <p><span className="quiet">{titleOf(news)}</span><span>{namesOf(news)}</span></p>
          {news.length > 1 ? <Button height={44} onClick={() => setOpen(true)}>{t.see}</Button> : <UseIt what={last} />}
        </>
      )}
      {line && (
        <div className={`xp-line ${lookOf(frame, filling)}`} aria-hidden={!!fresh}>
          <b className={run ? 'quiet' : ''}><Steady widest={frames.map((f) => t.gain(f.xp - from!))}>{says}</Steady></b>
          <Bar part={frame.part} old={fresh && filling ? oldPart(fresh.from, frame) : undefined} />
          <span className="quiet xp-level-now"><Steady widest={frames.map((f) => t.toGo(f.level, f.left))}>{filling && frame.kind === 'level' ? t.level(frame.level) : t.toGo(frame.level, frame.left)}</Steady></span>
        </div>
      )}
      <Aloud gain={fresh} news={opened ? news : []} />
      {open && <News news={news} onClose={() => setOpen(false)} />}
    </div>
  );
}
const NONE: readonly null[] = [];

/** The same for the standings and the podium, where there is only a corner free. An unlock opens from there. `late` is only for when nothing could show it before. */
export function XpCorner({ earned, late = null, shown = true }: XpProps & { late?: Earned | null }) {
  const { frame, fresh, filling, settled } = useGain([...earned, late], shown, CORNER), news = useNews(settled);
  const [open, setOpen] = useState(false), all = gainOf(earned), opened = settled && news.length > 0;
  return (
    <>
      {shown && !opened && !!(fresh || all) && (
        <p className={`xp-corner ${lookOf(frame, filling)}`} aria-hidden={!!fresh}>
          <b>{t.gain(fresh ? (filling ? frame.xp - fresh.from : fresh.gain) : all)}</b><span className="quiet xp-level-now">{t.level(frame.level)}</span>
          <Bar part={frame.part} old={fresh && filling ? oldPart(fresh.from, frame) : undefined} />
        </p>
      )}
      {opened && (
        <button type="button" className="xp-corner xp-open" onClick={() => setOpen(true)} aria-label={`${titleOf(news)}: ${namesOf(news)}`}>
          <Look of={news.at(-1)!} /><span>{t.freshShort(...countsOf(news))}</span>
        </button>
      )}
      <Aloud gain={fresh} news={opened ? news : []} />
      {open && <News news={news} onClose={() => setOpen(false)} />}
    </>
  );
}

const lookOf = (frame: Frame, filling: boolean) => (filling ? (frame.kind === 'level' ? 'xp-filling xp-up' : 'xp-filling') : '');
/** How much of the bar was there before. Nothing, once it has emptied for the next level. */
const oldPart = (from: number, frame: Frame): number => { const { level, into, of } = levelOf(from); return frame.kind === 'step' && frame.level === level ? into / of : 0; };
const Steady = ({ widest, children }: { widest: string[]; children: string }) => <span className="xp-steady">{[...new Set(widest)].map((w) => <i key={w} aria-hidden="true">{w}</i>)}<span>{children}</span></span>;
/** For screen readers: the gain once, whole, and later what it opened. Always there, or they would miss the first words. */
function Aloud({ gain, news }: { gain: { gain: number; from: number } | null; news: Unlock[] }) {
  const to = gain && levelOf(gain.from + gain.gain);
  return <p className="unseen" role="status">{news.length ? `${titleOf(news)}: ${namesOf(news)}` : to ? t.aloud(gain.gain, to.level, to.of - to.into) : ''}</p>;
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

/** While it fills, what is new is lighter than the `old` part. */
const Bar = ({ part, old }: { part: number; old?: number }) => <span className="xp-bar" aria-hidden="true"><i style={{ width: `${Math.floor(part * 100)}%` }} />{old !== undefined && <i className="xp-old" style={{ width: `${Math.floor(old * 100)}%` }} />}</span>;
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
