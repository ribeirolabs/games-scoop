import { wake } from '../kit/sound.ts';
import { changeSettings, MUSIC_LEVELS, useSettings } from '../settings.ts';
import { text } from '../text/index.ts';
import { Choice } from '../ui/index.ts';

const t = text.menus.settings, OPTIONS = (['off', ...MUSIC_LEVELS] as const).map((value) => ({ value, label: t.musicLevels[value] }));

/** Off, or how loud next to the card sounds. A phone's own buttons turn both up and down together. */
export function MusicVolume({ say }: { say?: string }) {
  const { music, musicLevel } = useSettings();
  return (
    <div className="music-volume">
      <Choice label={t.music[0]!} value={music ? musicLevel : 'off'} options={OPTIONS} onPick={(to) => {
        changeSettings(to === 'off' ? { music: false } : { music: true, musicLevel: to });
        wake(); // from both off there is no audio yet, and this tap may start it
      }} />
      {say && <p className="quiet">{say}</p>}
    </div>
  );
}
