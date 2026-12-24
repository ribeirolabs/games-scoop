import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FACES } from '@scoop/protocol';
import { cleanPlayerCode, codeGroups, isPlayerCode, playerPath, showCode } from '@scoop/player';
import { forgetLinkedPlayer, useLinkedPlayer } from '../screens/router.ts';
import { text } from '../text/index.ts';
import { copyText } from '../ui/copy.ts';
import { Button, Dialog, FaceImg } from '../ui/index.ts';
import { PlayerError } from './server.ts';
import { canShare, createCode, deleteSaved, findPlayer, join, stopSync, useSync, type Found } from './sync.ts';
import './sync.css';

const t = text.sync;
const whyOf = (error: unknown): string => t.errors[error instanceof PlayerError ? error.code : 'no-signal'];

/** In Settings: get a code, type one, or see the one in use. Not there in a build without a server. */
export function PlayerCode() {
  const { code, line, gone } = useSync(), linked = useLinkedPlayer();
  const [open, setOpen] = useState<'code' | 'type' | null>(null), [busy, setBusy] = useState(false), [why, setWhy] = useState('');
  const close = () => { forgetLinkedPlayer(); setOpen(null); };
  if (!canShare()) return null;

  const get = async () => {
    setBusy(true);
    setWhy('');
    try {
      await createCode();
      setOpen('code');
    } catch (error) {
      setWhy(whyOf(error));
    }
    setBusy(false);
  };
  return (
    <>
      <section className="sync" aria-label={t.title}>
        {code ? (
          <div className="sync-row">
            <div><div className="big">{t.label}</div><div className={line === 'full' ? 'warn' : 'quiet'} role="status">{t.line[line]}</div></div>
            <Button height={44} onClick={() => setOpen('code')}>{t.show}</Button>
          </div>
        ) : (
          <>
            <div><div className="big">{t.title}</div><p className="quiet">{t.say}</p></div>
            {(why || gone) && <p className="warn" role="alert">{why || t.gone}</p>}
            <div className="buttons">
              <Button height={44} disabled={busy} onClick={get}>{busy ? t.getting : t.get}</Button>
              <Button height={44} onClick={() => setOpen('type')}>{t.type}</Button>
            </div>
          </>
        )}
      </section>
      <hr />
      {linked !== null ? <JoinDialog key={linked} link={linked} onClose={close} />
        : open === 'type' ? <JoinDialog link={null} onClose={close} />
        : open === 'code' && code && <CodeDialog code={code} onClose={close} />}
    </>
  );
}

function CodeDialog({ code, onClose }: { code: string; onClose(): void }) {
  const { line } = useSync();
  const [asking, setAsking] = useState<'stop' | 'erase' | null>(null), [busy, setBusy] = useState(false), [why, setWhy] = useState('');
  if (asking) {
    const stop = asking === 'stop';
    const yes = async () => {
      if (stop) { stopSync(); return onClose(); }
      setBusy(true);
      try {
        await deleteSaved();
        onClose();
      } catch (error) {
        setWhy(whyOf(error));
        setBusy(false);
      }
    };
    return (
      <Dialog key={asking} label={stop ? t.stopAsk : t.eraseAsk} onClose={() => setAsking(null)}>
        <h2 className="title">{stop ? t.stopAsk : t.eraseAsk}</h2>
        <p className="quiet">{stop ? t.stopSay : t.eraseSay}</p>
        {why && <p className="warn" role="alert">{why}</p>}
        <div className="buttons"><Button disabled={busy} onClick={yes}>{stop ? t.stopYes : t.eraseYes}</Button><Button look="gold" data-first onClick={() => setAsking(null)}>{t.keepIt}</Button></div>
      </Dialog>
    );
  }
  return (
    <Dialog key="code" label={t.yours} className="sync-dialog" onClose={onClose}>
      <div className="sync-head"><div><h2 className="title">{t.yours}</h2><p className="quiet" role="status">{t.line[line]}</p></div><Button height={44} data-first onClick={onClose}>{t.close}</Button></div>
      <p className="sync-code" aria-label={[...code].join(' ')}>{codeGroups(code).map((group, i) => <span key={i} aria-hidden>{group}</span>)}</p>
      <div className="buttons"><Copy what={showCode(code)}>{t.copy}</Copy><Copy what={location.href.split(/[?#]/)[0] + playerPath(code)}>{t.copyLink}</Copy></div>
      <div className="sync-words"><p>{t.keep}</p><p className="quiet">{t.how}</p><p className="quiet">{t.tables} {t.expires}</p></div>
      <div className="sync-ends"><button type="button" onClick={() => setAsking('stop')}>{t.stop}</button><button type="button" onClick={() => setAsking('erase')}>{t.erase}</button></div>
    </Dialog>
  );
}

function Copy({ what, children }: { what: string; children: string }) {
  const [said, setSaid] = useState<string | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    setSaid((await copyText(what)) ? t.copied : t.copyFailed);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(null), 2500);
  };
  return <Button look="cream" height={48} onClick={copy}><span aria-live="polite">{said ?? children}</span></Button>;
}

/** A code typed here, or from a link. Shows whose it is, and joins only when told to. */
function JoinDialog({ link, onClose }: { link: string | null; onClose(): void }) {
  // As it was when this opened: joining changes it.
  const [mine] = useState(useSync().code);
  const [typed, setTyped] = useState(link ?? ''), [found, setFound] = useState<Found | null>(null), [busy, setBusy] = useState(false), [why, setWhy] = useState(link === '' ? t.badLink : '');
  const look = async (code: string) => {
    if (!isPlayerCode(code)) return setWhy(t.short);
    setBusy(true);
    setWhy('');
    try {
      setFound(await findPlayer(code));
    } catch (error) {
      setWhy(whyOf(error));
    }
    setBusy(false);
  };
  useEffect(() => { if (link && !mine) void look(link); }, []);

  if (link !== null && mine) {
    return (
      <Dialog key="mine" label={t.title} onClose={onClose}>
        <h2 className="title">{t.title}</h2>
        <p>{link === '' ? t.badLink : link === mine ? t.already : t.other}</p>
        <Button look="gold" data-first onClick={onClose}>{t.close}</Button>
      </Dialog>
    );
  }
  if (found) {
    const face = FACES.find((f) => f === found.face) ?? 'you';
    return (
      <Dialog key="found" label={t.found(found.name)} onClose={onClose}>
        <div className="sync-found"><span className="rim gold"><FaceImg face={face} size={3} /></span><div><h2 className="title">{t.found(found.name)}</h2><p className="quiet">{t.level(found.level)}</p></div></div>
        <p>{t.joins}</p>
        <p className="quiet">{t.tables}</p>
        <div className="buttons"><Button onClick={onClose}>{t.cancel}</Button><Button look="gold" data-first onClick={() => { void join(found); onClose(); }}>{t.use}</Button></div>
      </Dialog>
    );
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void look(typed); };
  return (
    <Dialog key="type" label={t.typeTitle} onClose={onClose}>
      <form className="column" onSubmit={submit} noValidate>
        <h2 className="title">{t.typeTitle}</h2>
        <div className="field">
          <label htmlFor="player-code">{t.label}</label>
          <input id="player-code" className="input sync-input" value={showCode(typed)} placeholder="K7Q2-M9XD-4HTP" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="go"
            aria-describedby="player-code-say" aria-invalid={!!why || undefined} data-first onChange={(e) => { setTyped(cleanPlayerCode(e.target.value)); setWhy(''); }} />
          <p id="player-code-say" className={why ? 'warn' : 'quiet'} role={why ? 'alert' : undefined}>{why || t.where}</p>
        </div>
        <div className="buttons"><Button onClick={onClose}>{t.cancel}</Button><Button type="submit" look="gold" disabled={busy}>{busy ? t.finding : t.find}</Button></div>
      </form>
    </Dialog>
  );
}
