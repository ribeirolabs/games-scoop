import { useId, useState, type ReactNode } from 'react';
import { playsInSilentMode } from '../kit/sound.ts';
import { spriteUrl } from '../kit/sprites.ts';
import { RoomImg } from '../rooms/RoomImg.tsx';
import { changeSettings, useSettings } from '../settings.ts';
import { text } from '../text/index.ts';
import { BackLink, Button, FaceImg, Page, SuitImg, Switch } from '../ui/index.ts';
import { has, useExperience } from '../xp/store.ts';
import { UNLOCKS } from '../xp/xp.ts';
import { LevelBar } from '../xp/XpLine.tsx';
import { PlayerCode } from '../sync/PlayerCode.tsx';
import { MusicVolume } from './MusicVolume.tsx';
import { usePlayer } from './player.ts';
import { WhoDialog } from './Who.tsx';

type Flag = 'sound' | 'vibration' | 'lessMotion' | 'fourColours';

export function SettingsPage() {
  const t = text.menus.settings, me = usePlayer();
  const [changing, setChanging] = useState(false);
  return (
    <Page back={<BackLink />} title={t.title} className="settings">
      <SettingsPanels collection>
        <div className="settings-me">
          <span className="rim gold"><FaceImg face={me.face} size={3} /></span>
          <div><div className="bigger">{me.name || t.noName}</div><div className="quiet">{t.nameAndFace}</div></div>
          <Button height={44} onClick={() => setChanging(true)}>{t.change}</Button>
        </div>
        <hr />
        <PlayerCode />
      </SettingsPanels>
      {changing && <WhoDialog onClose={() => setChanging(false)} />}
    </Page>
  );
}

/**
 * All but the name and face, which count from the next table. In a game this is everything there is to change.
 * `collection` shows your level and the looks still to come. Not in a game: nothing about experience while arranging.
 */
export function SettingsPanels({ collection = false, children }: { collection?: boolean; children?: ReactNode }) {
  const t = text.menus.settings, settings = useSettings(), backs = useId(), rooms = useId(), { level } = useExperience();
  // Someone with only the back room has nothing to choose in the middle of a game.
  const places = UNLOCKS.filter((u) => u.kind === 'room').filter(({ id }) => collection || has('room', id, level));
  const flip = (name: Flag) => <Switch key={name} label={t[name][0]!} say={name === 'sound' && playsInSilentMode ? t.soundOnPhone : t[name][1]!} on={settings[name]} onFlip={(on) => changeSettings({ [name]: on })} />;
  return (
    <div className="settings-panels">
      <section className="panel">
        {children}
        <MusicVolume say={playsInSilentMode ? t.soundOnPhone : t.music[1]!} />{flip('sound')}{flip('vibration')}{flip('lessMotion')}
      </section>
      <section className="panel">
        {flip('fourColours')}
        <div className="suits" aria-hidden>{(['s', 'h', 'c', 'd'] as const).map((suit) => <SuitImg key={suit} suit={suit} />)}</div>
        <fieldset className="backs">
          <legend>{t.back}</legend>
          {collection && <LevelBar />}
          <div className="backs-all">
            {UNLOCKS.filter((u) => u.kind === 'back').map(({ id: back, level: opens }) => {
              const open = has('back', back, level), needs = text.xp.level(opens);
              return (open || collection) && (
                <label key={back} className={open ? '' : 'locked'}>
                  <input type="radio" name={backs} aria-label={open ? t.backs[back] : `${t.backs[back]}, ${needs}`} disabled={!open} checked={settings.back === back} onChange={() => changeSettings({ back })} />
                  <img src={spriteUrl(`back-${back}`)} width={76} height={112} alt="" draggable={false} />
                  <span aria-hidden>{open ? t.backs[back] : needs}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        {places.length > 1 && (
          <fieldset className="backs places">
            <legend>{t.room}</legend>
            <div className="backs-all">
              {places.map(({ id: room, level: opens }) => {
                const open = has('room', room, level), needs = text.xp.level(opens);
                return (
                  <label key={room} className={open ? '' : 'locked'}>
                    <input type="radio" name={rooms} aria-label={open ? t.rooms[room] : `${t.rooms[room]}, ${needs}`} disabled={!open} checked={settings.room === room} onChange={() => changeSettings({ room })} />
                    <RoomImg room={room} />
                    <span aria-hidden>{open ? t.rooms[room] : needs}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
      </section>
    </div>
  );
}
