import { useEffect, useState, type FormEvent } from 'react';
import { CODE_LENGTH, type ErrorCode, type TablePeek } from '@scoop/protocol';
import { text } from '../text/index.ts';
import { BackLink, Button, FaceImg, usePhone } from '../ui/index.ts';
import { ErrorPage, Notice, SoloOnly } from './Notices.tsx';
import { rememberTable, type Player } from './player.ts';
import { useNet } from './plugs.ts';
import { cleanCode, go, isCode, tablePath } from './router.ts';
import { useWho } from './Who.tsx';

export type Refusal = ErrorCode | 'unreachable';
/** Why someone new cannot sit here, or null when they can. */
export const refusal = (peek: TablePeek | null): Refusal | null =>
  !peek ? 'no-table' : peek.phase !== 'waiting' ? 'started' : peek.open < 1 ? 'full' : null;
export const refusalText = (why: Refusal) => (why === 'unreachable' ? text.signal.unreachable : text.signal.errors[why]);

/** Code first. A phone asks for the name on the next screen, bigger ones on the same. */
export function Join() {
  const t = text.menus.join, net = useNet(), phone = usePhone(), who = useWho();
  const [code, setCode] = useState('');
  const [why, setWhy] = useState<Refusal | 'short' | null>(null);
  const [busy, setBusy] = useState(false);
  if (!net.online) return <SoloOnly />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isCode(code)) return setWhy('short');
    if (!phone && !who.submit()) return;
    setBusy(true);
    try {
      const no = refusal(await net.peekTable(code));
      if (!no) {
        if (!phone) rememberTable(code);
        return go(tablePath(code));
      }
      setWhy(no);
    } catch {
      setWhy('unreachable');
    }
    setBusy(false);
  };
  const problem = why === 'short' ? { title: t.shortCode } : why && refusalText(why);
  return (
    <main className="page join">
      <form className="split" onSubmit={submit} noValidate>
        <section className="split-felt code">
          <BackLink />
          <div>
            <h1 className="title">{t.title}</h1>
            <label htmlFor="code">{t.code}</label>
            <input id="code" className="input code-input" value={code} placeholder="K7Q2" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go"
              aria-describedby="code-say" aria-invalid={!!problem || undefined} onChange={(e) => { setCode(cleanCode(e.target.value)); setWhy(null); }} />
            <div id="code-say" className="code-say">{problem ? <Notice {...problem} /> : phone ? t.whereShort : t.where}</div>
          </div>
        </section>
        <section className="split-rest">
          {!phone && who.fields}
          <Button type="submit" look="gold" height={60} disabled={busy}>{busy ? t.finding : phone ? t.find : t.sit}</Button>
        </section>
      </form>
    </main>
  );
}

/** From an invite link, or the second step on a phone. */
export function Invite({ code, onSit }: { code: string; onSit(me: Player): void }) {
  const t = text.menus.join, net = useNet(), who = useWho();
  const [peek, setPeek] = useState<TablePeek | null>(null);
  const [why, setWhy] = useState<Refusal | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let gone = false;
    setWhy(null);
    if (code.length !== CODE_LENGTH || !isCode(code)) return setWhy('no-table');
    net.peekTable(code).then(
      (found) => { if (!gone) { setPeek(found); setWhy(refusal(found)); } },
      () => { if (!gone) setWhy('unreachable'); },
    );
    return () => { gone = true; };
  }, [code, net, tries]);
  if (why) return <ErrorPage why={why} onAgain={() => setTries(tries + 1)} />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const me = who.submit();
    if (me) onSit(me);
  };
  // Seats come in order, and whoever opened the table took the first one.
  const host = peek?.seats[0];
  return (
    <main className="page join">
      <form className="split invite" onSubmit={submit} noValidate>
        <section className="split-felt">
          <BackLink />
          <div className="invite-by">
            {host && <span className="rim gold"><FaceImg face={host.face} size={3} /></span>}
            <h1 className="title">{host ? t.invited(host.name) : t.invitedByNobody}</h1>
            <p>{t.table(code)}{peek && `, ${t.open(peek.open)}`}</p>
          </div>
        </section>
        <section className="split-rest">
          {who.fields}
          <div className="foot">
            <Button type="submit" look="gold" height={60} disabled={!peek}>{peek ? t.sit : t.finding}</Button>
            <p className="quiet centre">{t.noAccount}</p>
          </div>
        </section>
      </form>
    </main>
  );
}
