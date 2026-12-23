import { useEffect, useRef, useState } from 'react';
import type { ClientMessage, SeatView, TableView } from '@scoop/protocol';
import { text } from '../text/index.ts';
import { BackIcon, Button, clockText, FaceImg, PlusIcon, TableShape, useWide } from '../ui/index.ts';
import { inviteLink } from './router.ts';
import { TableSettingsDialog } from './TableForm.tsx';

/** Seats after yours in turn order, taken or not, so everyone sees themselves at the bottom. */
export function seatsAround(view: TableView): (SeatView | null)[] {
  return Array.from({ length: view.settings.seats }, (_, i) => view.seats.find((s) => s.seat === (view.you + i) % view.settings.seats) ?? null);
}
const PLACES = [['you'], ['you'], ['you', 'top'], ['you', 'left', 'right'], ['you', 'left', 'top', 'right']];

export function Lobby({ view, onSend, onLeave }: { view: TableView; onSend(message: ClientMessage): void; onLeave(): void }) {
  const t = text.menus.lobby, wide = useWide(), { settings } = view;
  const [changing, setChanging] = useState(false);
  const me = view.seats.find((s) => s.seat === view.you)!, host = view.seats.find((s) => s.seat === view.host);
  const hosting = view.you === view.host;
  const others = view.seats.filter((s) => s !== me);
  const waitingFor = others.filter((s) => !s.ready && s !== host);
  const canStart = others.length > 0 && waitingFor.length === 0;

  const start = () => {
    if (!me.ready) onSend({ type: 'ready', ready: true });
    onSend({ type: 'start' });
  };
  const seats = seatsAround(view).map((seat, i) => (
    <Seat key={seat ? `s${seat.seat}` : `o${i}`} seat={seat} you={seat === me} host={seat !== null && seat === host} place={PLACES[settings.seats]![i]!} wide={wide} />
  ));
  const waiting = others.length === 0 ? t.waitingForAnyone : waitingFor.length > 1 ? t.waitingForMany(waitingFor.length) : t.waitingFor(waitingFor[0]?.name ?? '');
  const say = others.length === 0 ? t.nobody : waitingFor.length > 1 ? `${waiting}.` : waitingFor[0] ? (waitingFor[0] === me ? t.sayReady : t.notReady(waitingFor[0].name)) : hosting || !host ? t.everyone : t.hostStarts(host.name);
  const main = hosting
    ? canStart ? <Button look="gold" className="lobby-go" onClick={start}>{t.start}</Button> : <Button look="low" className="lobby-go" disabled>{waiting}</Button>
    : me.ready ? <Button className="lobby-go" onClick={() => onSend({ type: 'ready', ready: false })}>{t.wait}</Button>
    : <Button look="gold" className="lobby-go" onClick={() => onSend({ type: 'ready', ready: true })}>{t.imReady}</Button>;
  const line = hosting || me.ready ? say : t.sayReady;

  return (
    <main className="page lobby">
      <h1 className="unseen">{t.title}</h1>
      <header className="page-head lobby-head">
        <button type="button" className="back" onClick={onLeave}><BackIcon />{t.leave}</button>
        <div className="side quiet">
          {wide ? <>{t.rounds(settings.rounds, clockText(settings.clock))}<br />{t.bonuses(settings.bonuses)}</>
            : <span>{t.roundsShort(settings.rounds, clockText(settings.clock))}</span>}
        </div>
      </header>
      <div className="lobby-table">
        {wide && <div className="lobby-shape"><TableShape shape="long" /></div>}
        <section className="lobby-code">
          <div className="pink" id="table-code">{t.code}</div>
          <div className="code-big" aria-labelledby="table-code">{view.code}</div>
          <InviteButtons code={view.code} />
        </section>
        <ul className="lobby-seats">{seats}</ul>
      </div>
      <footer className="lobby-foot">
        {/* On a phone the button already says it, except to a guest who is ready. */}
        <p className={!wide && (hosting || !me.ready) ? 'unseen' : 'quiet'} role="status">{wide && <>{t.twoOrMore}<br /></>}{line}</p>
        <div className="buttons">
          {hosting && <Button className="lobby-settings" onClick={() => setChanging(true)}>{text.menus.table.settings}</Button>}
          {main}
        </div>
      </footer>
      {changing && hosting && <TableSettingsDialog value={settings} taken={view.seats.length} onChange={(next) => onSend({ type: 'settings', settings: next })} onClose={() => setChanging(false)} />}
    </main>
  );
}

function Seat({ seat, you, host, place, wide }: { seat: SeatView | null; you: boolean; host: boolean; place: string; wide: boolean }) {
  const t = text.menus.lobby;
  if (!seat) return <li className={`seat open at-${place}`}>{wide && <span className="seat-plus"><PlusIcon /></span>}<span>{t.openSeat}</span></li>;
  const ready = seat.ready || host;
  const state = !seat.connected ? t.lost : !ready ? t.getting : !host || !wide ? t.ready : you ? t.hostReady : t.host;
  return (
    <li className={`seat at-${place}${seat.connected ? (ready ? ' ready' : '') : ' lost'}`}>
      <span className="seat-face"><FaceImg face={seat.face} size={3} gone={!seat.connected} /></span>
      <span className="seat-text"><span className="seat-name">{you ? text.common.you : seat.name}</span><span className="seat-state">{state}</span></span>
    </li>
  );
}

function InviteButtons({ code }: { code: string }) {
  const t = text.menus.lobby;
  const [said, setSaid] = useState<'copied' | 'failed' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const url = inviteLink(code);
  const copy = async () => {
    setSaid((await copyText(url)) ? 'copied' : 'failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(null), 2500);
  };
  // Closing the share sheet rejects. Nothing to say about that.
  const share = () => void navigator.share({ title: text.title, text: t.shareText, url }).catch(() => {});
  return (
    <>
      <div className="buttons lobby-invite">
        <Button look="cream" height={48} onClick={copy}><span aria-live="polite">{said === 'copied' ? t.copied : said === 'failed' ? t.copyFailed : t.copy}</span></Button>
        {'share' in navigator && <Button look="cream" height={48} className="share" onClick={share}>{t.share}</Button>}
      </div>
      {said === 'failed' && <p className="lobby-link">{url}</p>}
    </>
  );
}

/** Browsers offer the clipboard on secure pages only. A phone on the home network needs the old way. */
async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const box = document.createElement('textarea');
    box.value = value;
    box.style.cssText = 'position:fixed;opacity:0';
    document.body.append(box);
    box.select();
    const worked = document.execCommand('copy');
    box.remove();
    return worked;
  }
}
