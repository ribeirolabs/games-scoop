import { useEffect, useState } from 'react';
import { text } from '../text/index.ts';
import { Button } from '../ui/index.ts';
import { isNewest, readVersion, type Newest } from './version.ts';

const t = text.version, written = typeof document === 'undefined' ? null : document.querySelector<HTMLMetaElement>('meta[name=version]')?.content, mine = readVersion(written);

/** Asks when this comes on screen, and again when the player comes back to the game: on a home screen it stays open for days. */
function useNewest(): Newest | null {
  const [newest, setNewest] = useState<Newest | null>(null);
  useEffect(() => {
    if (!mine) return;
    let gone = false;
    const look = () => { if (!document.hidden) void isNewest(written!).then((is) => { if (!gone) setNewest(is); }); };
    look();
    document.addEventListener('visibilitychange', look);
    return () => { gone = true; document.removeEventListener('visibilitychange', look); };
  }, []);
  return newest;
}

/** Not there while developing: only a build has a version. `playing`: no button, because it would load the page again under a game. */
export function VersionLine({ playing = false }: { playing?: boolean }) {
  const newest = useNewest();
  if (!mine) return null;
  return (
    <div className="version">
      <p className="quiet">{t.version(mine.made, mine.commit)}<br /><span role="status">{newest && (newest === 'no' && playing ? t.later : t.newest[newest])}</span></p>
      {newest === 'no' && !playing && <Button height={44} onClick={() => location.reload()}>{t.update}</Button>}
    </div>
  );
}

/** On Home, only when there is a newer version. An installed game has no reload button of its own. */
export function VersionNews() {
  const newest = useNewest();
  return <div className="home-news" role="status">{newest === 'no' && <Button height={44} onClick={() => location.reload()}>{t.news}</Button>}</div>;
}
