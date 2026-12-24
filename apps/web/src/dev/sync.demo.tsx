import { useState } from 'react';
import { DEFAULT_SETTINGS } from '@scoop/rules';
import { Solo } from '../screens/Game.tsx';
import { OvertakenBar } from '../sync/Overtaken.tsx';
import '../screens/screens.css';

/** `#/dev/sync/further` and `#/dev/sync/ended`: a solo run that went on on another device. */
export default function SyncDemo() {
  const [what] = useState(location.hash.endsWith('ended') ? 'ended' as const : 'further' as const);
  return <div className="app"><Solo mode="one" cards={DEFAULT_SETTINGS.cards} /><OvertakenBar what={what} onPress={() => console.log('press')} /></div>;
}
