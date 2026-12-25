import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Back, Forward, Note } from '../art/icons.tsx';
import { playsInSilentMode } from '../kit/sound.ts';
import { spriteUrl } from '../kit/sprites.ts';
import { RoomImg } from '../rooms/RoomImg.tsx';
import { changeSettings, useSettings } from '../settings.ts';
import { PlayerCode } from '../sync/PlayerCode.tsx';
import { canShare } from '../sync/sync.ts';
import { text } from '../text/index.ts';
import { BackLink, Button, Dialog, FaceImg, Page, SuitImg, Switch, useMedia } from '../ui/index.ts';
import { has, useExperience } from '../xp/store.ts';
import { LevelBar, LevelLine } from '../xp/XpLine.tsx';
import { UNLOCKS } from '../xp/xp.ts';
import { VersionLine } from '../version/VersionLine.tsx';
import { MusicVolume } from './MusicVolume.tsx';
import { usePlayer } from './player.ts';
import { putBefore, replace, SETTINGS_PAGES, stepBack, useStep, type SettingsPageName } from './router.ts';
import { WhoDialog } from './Who.tsx';

const t = text.menus.settings, LIST = '#/settings', pathOf = (page: SettingsPageName) => `${LIST}/${page}`;

/** A list that says what is set now, and a page for each line of it. On a computer the two stand side by side. */
export function SettingsPage({ page }: { page: SettingsPageName | null }) {
  // As in screens.css. A phone on its side is wide too, but has no room for two things that scroll.
  const both = useMedia('(min-width: 900px) and (min-height: 500px)'), shown = page ?? (both ? 'cards' : null);
  const was = useRef(page), box = useRef<HTMLDivElement>(null);
  // Back goes from a page to the list, also for whoever came straight to the page.
  useLayoutEffect(() => { if (page && !both) putBefore(LIST); }, [page, both]);
  useEffect(() => {
    if (was.current === page) return;
    const from = was.current;
    was.current = page;
    // To what is new on screen, and on the way back to the line you came from.
    if (!both) box.current?.querySelector<HTMLElement>(page ? 'h1' : `[data-page=${from}]`)?.focus();
  }, [page, both]);

  const open = (to: SettingsPageName) => (e: MouseEvent) => {
    if (!both || e.metaKey || e.ctrlKey || e.shiftKey) return;
    // Nothing goes away on a computer, so there is nothing to go back to either.
    e.preventDefault();
    replace(pathOf(to));
  };
  const list = (
    <nav className="set-list" aria-label={t.title}>
      {useLines(true).map(({ id, pic, name, say }) => (
        <a key={id} href={pathOf(id)} className="set-line" data-page={id} aria-current={both && id === shown ? 'page' : undefined} onClick={open(id)}><Line pic={pic} name={name} say={say} /></a>
      ))}
    </nav>
  );
  return (
    <div ref={box} className="fill">
      {both ? (
        <Page back={<BackLink onStep={stepBack} />} title={t.title} className="settings">
          <div className="set-both">
            <div className="set-side">{list}<LevelBar /><VersionLine /></div>
            <section className="set-page panel" key={shown} aria-label={t.pages[shown!]}><Contents page={shown!} collection /></section>
          </div>
        </Page>
      ) : shown ? (
        <Page key={shown} back={<BackLink to={LIST} onStep={stepBack}>{t.title}</BackLink>} title={t.pages[shown]} className="settings">
          <div className="set-page"><Contents page={shown} collection /></div>
        </Page>
      ) : (
        <Page key="list" back={<BackLink onStep={stepBack} />} title={t.title} className="settings">
          <div className="set-side">{list}<LevelBar /><VersionLine /></div>
        </Page>
      )}
    </div>
  );
}

/** The same over a game, without what counts from the next table, and nothing about experience. The browser's Back closes it one step at a time. */
export function SettingsInGame({ clock, onClose }: { clock: ReactNode; onClose(): void }) {
  const [page, setPage] = useState<SettingsPageName | null>(null), [from, setFrom] = useState<SettingsPageName | null>(null);
  const lines = useLines(false), up = () => { setFrom(page); setPage(null); };
  useStep(onClose);
  const close = (first: boolean) => <Button height={44} data-first={first || undefined} onClick={onClose}>{text.menus.points.close}</Button>;
  if (page) {
    return (
      <Dialog key={page} label={t.pages[page]} className="set-dialog" onClose={up}>
        <Step onBack={up} />
        {clock}
        <div className="menu-head"><button type="button" className="back" onClick={up}><Back />{text.common.back}</button><h2 className="big" tabIndex={-1} data-first>{t.pages[page]}</h2>{close(false)}</div>
        <div className="set-page"><Contents page={page} /></div>
      </Dialog>
    );
  }
  return (
    <Dialog key="list" label={t.title} className="set-dialog" onClose={onClose}>
      {clock}
      <div className="menu-head"><h2 className="title">{t.title}</h2>{close(!from)}</div>
      <div className="set-list">
        {lines.map(({ id, pic, name, say }) => <button key={id} type="button" className="set-line" data-first={id === from || undefined} onClick={() => setPage(id)}><Line pic={pic} name={name} say={say} /></button>)}
      </div>
      <VersionLine playing />
    </Dialog>
  );
}
function Step({ onBack }: { onBack(): void }) {
  useStep(onBack);
  return null;
}

interface LineOf { id: SettingsPageName; pic: ReactNode; name: string; say: string }
/** The list. Language gets a line of its own here, and a page in `Contents`. */
function useLines(all: boolean): LineOf[] {
  const s = useSettings(), me = usePlayer(), { level } = useExperience();
  const lines: Record<SettingsPageName, LineOf | null> = {
    you: all ? { id: 'you', pic: <FaceImg face={me.face} size={2} />, name: me.name || t.noName, say: canShare() ? t.youSay : t.nameAndFace } : null,
    cards: { id: 'cards', pic: <img src={spriteUrl(`back-${s.back}`)} width={38} height={56} alt="" draggable={false} />, name: t.pages.cards, say: t.cardsSay(t.backs[s.back], s.fourColours) },
    // Someone with only the back room has nothing to choose in the middle of a game.
    place: all || UNLOCKS.filter((u) => u.kind === 'room' && has('room', u.id, level)).length > 1 ? { id: 'place', pic: <RoomImg room={s.room} />, name: t.pages.place, say: t.rooms[s.room] } : null,
    sound: { id: 'sound', pic: <Note />, name: t.pages.sound, say: t.soundSay(s.music, s.sound, s.lessMotion) },
  };
  return SETTINGS_PAGES.flatMap((id) => lines[id] ?? []);
}
const Line = ({ pic, name, say }: Omit<LineOf, 'id'>) => <><span className="set-pic" aria-hidden>{pic}</span><span className="set-words"><span className="big">{name}</span> <span className="quiet">{say}</span></span><Forward /></>;

type Flag = 'sound' | 'vibration' | 'lessMotion' | 'fourColours';
function Flip({ name }: { name: Flag }) {
  return <Switch label={t[name][0]!} say={t[name][1]!} on={useSettings()[name]} onFlip={(on) => changeSettings({ [name]: on })} />;
}

/** `collection` shows your level and the looks still to come. Not in a game. */
function Contents({ page, collection = false }: { page: SettingsPageName; collection?: boolean }) {
  switch (page) {
    case 'you': return <You />;
    case 'cards': return (
      <>
        <Looks kind="back" name={t.back} collection={collection} />
        <div className="set-colours">
          <Flip name="fourColours" />
          <div className="suits" aria-hidden>{(['s', 'h', 'c', 'd'] as const).map((suit) => <SuitImg key={suit} suit={suit} />)}</div>
        </div>
      </>
    );
    case 'place': return <Looks kind="room" name={t.room} collection={collection} />;
    case 'sound': return <><MusicVolume say={t.music[1]!} /><Flip name="sound" />{playsInSilentMode && <p className="quiet">{t.soundOnPhone}</p>}<Flip name="vibration" /><Flip name="lessMotion" /></>;
  }
}

/** They count from the next table, so they are not there during a game. */
function You() {
  const me = usePlayer(), [changing, setChanging] = useState(false);
  return (
    <>
      <div className="settings-me">
        <span className="rim gold"><FaceImg face={me.face} size={3} /></span>
        <div><div className="bigger">{me.name || t.noName}</div><div className="quiet">{t.nameAndFace}</div></div>
        <Button height={44} onClick={() => setChanging(true)}>{t.change}</Button>
      </div>
      <PlayerCode />
      {changing && <WhoDialog onClose={() => setChanging(false)} />}
    </>
  );
}

/** All the card backs, or all the places. */
function Looks({ kind, name, collection }: { kind: 'back' | 'room'; name: string; collection: boolean }) {
  const group = useId(), settings = useSettings(), { level } = useExperience();
  return (
    <fieldset className={`backs${kind === 'room' ? ' places' : ''}`}>
      <legend className="unseen">{name}</legend>
      {collection && <LevelLine />}
      <div className="backs-all">
        {UNLOCKS.filter((u) => u.kind === kind).map((u) => {
          const open = has(u.kind, u.id, level), needs = text.xp.level(u.level), called = u.kind === 'back' ? t.backs[u.id] : t.rooms[u.id];
          return (open || collection) && (
            <label key={u.id} className={open ? '' : 'locked'}>
              <input type="radio" name={group} aria-label={open ? called : `${called}, ${needs}`} disabled={!open} checked={settings[kind] === u.id} onChange={() => changeSettings(u.kind === 'back' ? { back: u.id } : { room: u.id })} />
              {u.kind === 'back' ? <img src={spriteUrl(`back-${u.id}`)} width={76} height={112} alt="" draggable={false} /> : <RoomImg room={u.id} />}
              <span aria-hidden>{open ? called : needs}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
