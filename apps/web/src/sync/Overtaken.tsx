import { go } from '../screens/router.ts';
import type { Game } from '../solo/run.ts';
import { text } from '../text/index.ts';
import { catchUp, useOvertaken } from './sync.ts';
import './sync.css';

/** Over a solo run that went on somewhere else. Nothing on the table changes until this is pressed. */
export function Overtaken({ game, onCatchUp }: { game: Game; onCatchUp(): void }) {
  const what = useOvertaken(game);
  if (!what) return null;
  // Leaving puts in what came from the other device, and a run that ended is no longer there.
  const press = () => { if (what === 'ended') return go('#/alone'); catchUp(); onCatchUp(); };
  return <OvertakenBar what={what} onPress={press} />;
}

/** One small button, clear of Menu, Home and the cards. */
export function OvertakenBar({ what, onPress }: { what: 'further' | 'ended'; onPress(): void }) {
  return (
    <div className="overtaken" role="status">
      <button type="button" onClick={onPress}><span>{text.sync[what]}</span> <b>{what === 'ended' ? text.sync.leave : text.sync.catchUp}</b></button>
    </div>
  );
}
