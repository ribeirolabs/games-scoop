import { useId, useState, type ReactNode } from 'react';
import { playsInSilentMode } from '../kit/sound.ts';
import { spriteUrl } from '../kit/sprites.ts';
import { changeSettings, useSettings, type Settings } from '../settings.ts';
import { text } from '../text/index.ts';
import { BackLink, Button, FaceImg, Page, SuitImg, Switch } from '../ui/index.ts';
import { usePlayer } from './player.ts';
import { WhoDialog } from './Who.tsx';

const BACKS: Settings['back'][] = ['lattice', 'moon', 'palm'];
type Flag = 'music' | 'sound' | 'vibration' | 'lessMotion' | 'fourColours';

export function SettingsPage() {
  const t = text.menus.settings, me = usePlayer();
  const [changing, setChanging] = useState(false);
  return (
    <Page back={<BackLink />} title={t.title} className="settings">
      <SettingsPanels>
        <div className="settings-me">
          <span className="rim gold"><FaceImg face={me.face} size={3} /></span>
          <div><div className="bigger">{me.name || t.noName}</div><div className="quiet">{t.nameAndFace}</div></div>
          <Button height={44} onClick={() => setChanging(true)}>{t.change}</Button>
        </div>
        <hr />
      </SettingsPanels>
      {changing && <WhoDialog onClose={() => setChanging(false)} />}
    </Page>
  );
}

/** All but the name and face, which count from the next table. In a game this is everything there is to change. */
export function SettingsPanels({ children }: { children?: ReactNode }) {
  const t = text.menus.settings, settings = useSettings(), backs = useId();
  const flip = (name: Flag) => <Switch key={name} label={t[name][0]!} say={name === 'sound' && playsInSilentMode ? t.soundOnPhone : t[name][1]!} on={settings[name]} onFlip={(on) => changeSettings({ [name]: on })} />;
  return (
    <div className="settings-panels">
      <section className="panel">
        {children}
        {flip('music')}{flip('sound')}{flip('vibration')}{flip('lessMotion')}
      </section>
      <section className="panel">
        {flip('fourColours')}
        <div className="suits" aria-hidden>{(['s', 'h', 'c', 'd'] as const).map((suit) => <SuitImg key={suit} suit={suit} />)}</div>
        <fieldset className="backs">
          <legend>{t.back}</legend>
          <div>
            {BACKS.map((back) => (
              <label key={back}>
                <input type="radio" name={backs} aria-label={t.backs[back]} checked={settings.back === back} onChange={() => changeSettings({ back })} />
                <img src={spriteUrl(`back-${back}`)} width={76} height={112} alt="" draggable={false} />
              </label>
            ))}
          </div>
        </fieldset>
      </section>
    </div>
  );
}
