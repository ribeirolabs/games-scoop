import { useState } from 'react';
import { DEFAULT_SETTINGS } from '@scoop/rules';
import { text } from '../text/index.ts';
import { BackLink, Button, FaceImg, Page, TableShape } from '../ui/index.ts';
import { Notice, problemOf, SoloOnly, type Problem } from './Notices.tsx';
import { rememberTable, usePlayer } from './player.ts';
import { useNet } from './plugs.ts';
import { go, tablePath } from './router.ts';
import { about, TableForm } from './TableForm.tsx';
import { WhoPage } from './Who.tsx';

export function NewTable() {
  const t = text.menus.table, net = useNet(), me = usePlayer();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [asking, setAsking] = useState(!me.name);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Problem | null>(null);
  if (!net.online) return <SoloOnly />;
  if (asking) return <WhoPage onDone={() => setAsking(false)} />;

  const create = async () => {
    setBusy(true);
    setFailed(null);
    try {
      const code = await net.createTable(settings);
      rememberTable(code);
      go(tablePath(code));
    } catch (error) {
      setFailed(problemOf(error));
      setBusy(false);
    }
  };
  // Everyone but you, in the order they fill up on screen.
  const open = ['top', 'left', 'right'].slice(0, settings.seats - 1);
  return (
    <Page back={<BackLink />} className="new-table">
      <div className="new-table-shape" aria-hidden>
        <TableShape shape="square" />
        <span className="new-seat you"><FaceImg face={me.face} size={4} /></span>
        {open.map((place) => <span key={place} className={`new-seat ${place}`}>{t.open}</span>)}
        <span className="new-table-name">{t.yours}</span>
      </div>
      <div className="column">
        <h1 className="title">{t.fresh}</h1>
        <TableForm value={settings} onChange={setSettings} />
        {failed && <Notice {...text.signal.errors[failed]} />}
        <div className="foot new-foot">
          <Button look="gold" height={60} disabled={busy} onClick={create}>{busy ? t.creating : t.create}</Button>
          <p className="quiet centre">{about(settings)}</p>
        </div>
      </div>
    </Page>
  );
}
