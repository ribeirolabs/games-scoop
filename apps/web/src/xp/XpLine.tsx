import { useEffect, useId, useState } from 'react';
import { S } from '../kit/sound.ts';
import { spriteUrl } from '../kit/sprites.ts';
import { changeSettings, useSettings, type Back } from '../settings.ts';
import { text } from '../text/index.ts';
import { Button, Dialog } from '../ui/index.ts';
import { gainOf, tellUpTo, useExperience } from './store.ts';
import { opened, type Earned, type Unlock } from './xp.ts';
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
  if (news.length) {
    const back = news.at(-1)!.id;
    return (
      <div className={`xp xp-news${shown ? '' : ' xp-hidden'}`}>
        <BackImg back={back} />
        <p><span className="quiet">{t.newBack(news.length)}</span><span>{namesOf(news)}</span></p>
        <UseIt back={back} />
        {shown && <p className="unseen" role="status">{t.newBack(news.length)}: {namesOf(news)}</p>}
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
  const back = news.at(-1)!.id, close = () => setOpen(false);
  return (
    <>
      <button type="button" className="xp-corner xp-open" onClick={() => setOpen(true)} aria-label={`${t.newBack(news.length)}: ${namesOf(news)}`}>
        <BackImg back={back} /><span>{t.newShort}</span>
      </button>
      <p className="unseen" role="status">{t.newBack(news.length)}: {namesOf(news)}</p>
      {open && (
        <Dialog label={t.newBack(news.length)} className="xp-dialog" onClose={close}>
          <p className="quiet">{t.newBack(news.length)}</p>
          <div className="xp-backs">{news.map(({ id }) => <BackImg key={id} back={id} />)}</div>
          <h2 className="title">{namesOf(news)}</h2>
          <div className="buttons"><Button onClick={close}>{t.close}</Button><Button look="gold" data-first onClick={() => { changeSettings({ back }); close(); }}>{t.use}</Button></div>
        </Dialog>
      )}
    </>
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

const Bar = ({ part }: { part: number }) => <span className="xp-bar" aria-hidden="true"><i style={{ width: `${Math.floor(part * 100)}%` }} /></span>;
const BackImg = ({ back }: { back: Back }) => <img className="xp-back" src={spriteUrl(`back-${back}`)} alt="" draggable={false} />;
const namesOf = (news: Unlock[]) => news.map(({ id }) => text.menus.settings.backs[id]).join(', ');

function UseIt({ back }: { back: Back }) {
  const used = useSettings().back === back;
  return <Button height={44} disabled={used} onClick={() => changeSettings({ back })}>{used ? t.used : t.use}</Button>;
}

/** What has opened and was not shown yet. Shown once, wherever that is first, and it stays for as long as this is on screen. */
function useNews(shown: boolean): Unlock[] {
  const { level, told } = useExperience();
  const [news, setNews] = useState(() => opened(told, level));
  useEffect(() => {
    const more = opened(told, level).filter((u) => !news.includes(u));
    if (more.length) setNews([...news, ...more]);
    if (!shown || told >= level) return;
    if (opened(told, level).length) S.flip();
    tellUpTo(level);
  }, [shown, level, told]);
  return news;
}
