import { useEffect, useRef, useState } from 'react';
import type { ClientMessage, SeatView, TableView } from '@scoop/protocol';
import { cardsEach, MIN_PLAYERS, type TableSettings } from '@scoop/rules';
import { text } from '../text/index.ts';
import { Back, Plus } from '../art/icons.tsx';
import { Button, clockText, FaceImg, Sheet, TableShape, useWide } from '../ui/index.ts';
import { inviteLink } from './router.ts';
import { TableSettingsDialog } from './TableForm.tsx';

/** Seats after yours in turn order, taken or not, so everyone sees themselves at the bottom. */
export function seatsAround(view: TableView): (SeatView | null)[] {
  return Array.from({ length: view.settings.seats }, (_, i) => view.seats.find((s) => s.seat === (view.you + i) % view.settings.seats) ?? null);
}
/** What a round would deal with the people here, and what it comes to if the other seats fill. Never more than anyone will get. */
export function cardsLine(settings: TableSettings, players: number): string {
  const t = text.menus.lobby, now = cardsEach(settings, Math.max(MIN_PLAYERS, players)), full = cardsEach(settings, settings.seats);
  return now < settings.cards ? t.cardsNow(now, players) : full < now ? t.cardsLater(now, full, settings.seats) : t.cards(now);
}
const PLACES = [['you'], ['you'], ['you', 'top'], ['you', 'left', 'right'], ['you', 'left', 'top', 'right']];

export function Lobby({ view, onSend, onLeave }: { view: TableView; onSend(message: ClientMessage): void; onLeave(): void }) {
  const t = text.menus.lobby, wide = useWide(), { settings } = view;
  const [changing, setChanging] = useState(false);
  const me = view.seats.find((s) => s.seat === view.you)!, host = view.seats.find((s) => s.seat === view.host);
  const hosting = view.you === view.host;
  const others = view.seats.filter((s) => s !== me && !s.away), cards = cardsLine(settings, view.seats.filter((s) => !s.away).length);
  const waitingFor = others.filter((s) => !s.connected || (!s.ready && s !== host));
  const canStart = others.length > 0 && waitingFor.length === 0;

  const seats = seatsAround(view).map((seat, i) => (
    <Seat key={seat ? `s${seat.seat}` : `o${i}`} seat={seat} you={seat === me} host={seat !== null && seat === host} place={PLACES[settings.seats]![i]!} wide={wide} />
  ));
  const waiting = others.length === 0 ? t.waitingForAnyone : waitingFor.length > 1 ? t.waitingForMany(waitingFor.length) : t.waitingFor(waitingFor[0]?.name ?? '');
  const say = others.length === 0 ? t.nobody : waitingFor.length > 1 ? `${waiting}.` : waitingFor[0] ? (waitingFor[0].connected ? t.notReady(waitingFor[0].name) : `${text.signal.lost(waitingFor[0].name)}.`) : hosting || !host ? t.everyone : t.hostStarts(host.name);
  // Still away after the last match. Coming back works at once here.
  const main = me.away ? <Button look="gold" className="lobby-go" onClick={() => onSend({ type: 'back' })}>{text.signal.imBack}</Button>
    : hosting
    ? canStart ? <Button look="gold" className="lobby-go" onClick={() => onSend({ type: 'start' })}>{t.start}</Button> : <Button look="low" className="lobby-go" disabled>{waiting}</Button>
    : me.ready ? <Button className="lobby-go" onClick={() => onSend({ type: 'ready', ready: false })}>{t.wait}</Button>
    : <Button look="gold" className="lobby-go" onClick={() => onSend({ type: 'ready', ready: true })}>{t.imReady}</Button>;
  const line = me.away ? `${text.signal.youAway}.` : hosting || me.ready ? say : t.sayReady;

  return (
    <Sheet className="lobby">
      <h1 className="unseen">{t.title}</h1>
      <header className="sheet-head lobby-head">
        <button type="button" className="back" onClick={onLeave}><Back />{t.leave}</button>
        <div className="side quiet">
          {wide ? <>{t.rounds(settings.rounds, clockText(settings.clock))}<br />{cards}<br />{t.bonuses(settings.bonuses)}</>
            : <>{t.roundsShort(settings.rounds, clockText(settings.clock))}<br />{cards}</>}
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
        <p className={!wide && (me.away || hosting || !me.ready) ? 'unseen' : 'quiet'} role="status">{wide && <>{t.twoOrMore}<br /></>}{line}</p>
        <div className="buttons">
          {hosting && <Button className="lobby-settings" onClick={() => setChanging(true)}>{text.menus.table.settings}</Button>}
          {main}
        </div>
      </footer>
      {changing && hosting && <TableSettingsDialog value={settings} taken={view.seats.length} onChange={(next) => onSend({ type: 'settings', settings: next })} onClose={() => setChanging(false)} />}
    </Sheet>
  );
}

function Seat({ seat, you, host, place, wide }: { seat: SeatView | null; you: boolean; host: boolean; place: string; wide: boolean }) {
  const t = text.menus.lobby;
  if (!seat) return <li className={`seat open at-${place}`}>{wide && <span className="seat-plus"><Plus /></span>}<span>{t.openSeat}</span></li>;
  const ready = seat.ready || host;
  const out = !seat.connected || seat.away;
  const state = seat.away ? text.signal.seats.away : !seat.connected ? t.lost : !ready ? t.getting : !host || !wide ? t.ready : you ? t.hostReady : t.host;
  return (
    <li className={`seat at-${place}${out ? ' lost' : ready ? ' ready' : ''}`}>
      <span className="seat-face"><FaceImg face={seat.face} size={3} gone={out} /></span>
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
