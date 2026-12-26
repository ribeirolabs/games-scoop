import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { S, wake } from '../kit/index.ts';
import { Share } from '../art/icons.tsx';
import { useSettings } from '../settings.ts';
import { text } from '../text/index.ts';
import { makePicture } from './draw.ts';
import { send, type Sent } from './send.ts';
import type { Shared } from './words.ts';
import './share.css';

const t = text.share;

/** For a result that has been told, never before. `icon` instead of the word. Makes the picture as soon as it is there, so that a tap only has to hand it over. */
export function ShareButton({ what, className, icon = false }: { what: Shared; className: string; icon?: boolean }) {
  const { back, room, fourColours } = useSettings(), key = JSON.stringify([what, back, room, fourColours]);
  const ready = useRef<{ key: string; file: File } | null>(null), making = useRef<{ key: string; file: Promise<File> } | null>(null), waiting = useRef(false);
  const [says, setSays] = useState<{ sent: Sent | 'failed' } | null>(null);

  const make = (): Promise<File> => {
    if (making.current?.key === key) return making.current.file;
    const file = makePicture(what).then((blob) => new File([blob], 'scoop.png', { type: 'image/png' }));
    making.current = { key, file };
    file.then((f) => { if (making.current?.key === key) ready.current = { key, file: f }; }, () => { if (making.current?.key === key) making.current = null; });
    return file;
  };
  useEffect(() => {
    // After the page has drawn the button.
    const timer = setTimeout(() => void make().catch(() => {}), 60);
    return () => clearTimeout(timer);
  }, [key]);
  useEffect(() => {
    if (!says) return;
    const timer = setTimeout(() => setSays(null), 4000);
    return () => clearTimeout(timer);
  }, [says]);

  const tap = async () => {
    wake();
    S.pick();
    if (waiting.current) return;
    setSays(null);
    try {
      // No await in front of this one: see `send`.
      if (ready.current?.key === key) return setSays({ sent: await send(ready.current.file) });
      waiting.current = true;
      const file = await make().finally(() => { waiting.current = false; });
      setSays({ sent: await send(file, true) });
    } catch {
      setSays({ sent: 'failed' });
    }
  };
  const words = says && says.sent !== 'shared' && says.sent !== 'closed' ? t[says.sent] : '';
  return (
    <>
      <button type="button" className={className} aria-label={t.aloud} onClick={() => void tap()}>{icon ? <Share pixel={3} colour="var(--cream)" /> : t.share}</button>
      {createPortal(<div className="share-news" role="status">{words && <p>{words}</p>}</div>, document.body)}
    </>
  );
}
