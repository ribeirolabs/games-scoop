import { useEffect, useRef, useState } from 'react';
import { CARDS_OPTIONS, cardsEach, CLOCK, OPEN_TURNS, OPEN_WITH_FRIENDS, openForm, ROUNDS_OPTIONS, SEATS_OPTIONS, sureTurns, TURN_CLOCK, type TableSettings } from '@scoop/rules';
import { text } from '../text/index.ts';
import { Button, Choice, clockText, Dialog, Stepper } from '../ui/index.ts';

const plain = <T extends number>(values: readonly T[]) => values.map((value) => ({ value, label: String(value) }));

/** What the host may choose. The options come from the rules, not from here. */
export function TableForm({ value, onChange, taken = 0 }: { value: TableSettings; onChange(next: TableSettings): void; taken?: number }) {
  const t = text.menus.table, clock = { show: clockText, aloud: (s: number) => t.clockAloud(Math.floor(s / 60), s % 60), less: t.less, more: t.more };
  const rounds = <Choice label={t.rounds} value={value.rounds} options={plain(ROUNDS_OPTIONS)} onPick={(rounds) => onChange({ ...value, rounds })} />;
  const bonuses = <Choice label={t.bonuses} value={value.bonuses} options={[{ value: true, label: t.on }, { value: false, label: t.off }]} onPick={(bonuses) => onChange({ ...value, bonuses })} />;
  return (
    <>
      {OPEN_WITH_FRIENDS && <Choice label={t.game} value={value.open} options={[{ value: false, label: t.atOnce }, { value: true, label: t.openFace }]} onPick={(open) => onChange({ ...value, open })} />}
      {OPEN_WITH_FRIENDS ? <div className="choice-pair">{rounds}{bonuses}</div> : rounds}
      {value.open ? <Stepper key="turn" label={t.turn} value={value.turn} {...TURN_CLOCK} {...clock} onPick={(turn) => onChange({ ...value, turn })} />
        : <Stepper key="clock" label={t.clock} value={value.clock} {...CLOCK} {...clock} onPick={(clock) => onChange({ ...value, clock })} />}
      <div className="choice-pair">
        <Choice label={t.seats} value={value.seats} options={plain(SEATS_OPTIONS)} disabled={(seats) => seats < taken} onPick={(seats) => onChange({ ...value, seats })} />
        {!value.open && <Choice label={t.cards} value={value.cards} options={plain(CARDS_OPTIONS)} onPick={(cards) => onChange({ ...value, cards })} />}
        <p className="quiet" role="status">{value.open ? text.open.formSay(value.seats) : t.cardsSay(value.cards, value.seats, cardsEach(value, value.seats))}</p>
      </div>
      {!OPEN_WITH_FRIENDS && bonuses}
    </>
  );
}

/** From the design: every hand takes its whole clock, plus half a minute to watch. In open face, every turn of everyone. */
export const about = ({ rounds, clock, open, turn, seats }: TableSettings): string =>
  text.menus.table.about(Math.round((rounds * ((open ? turn * seats * sureTurns(OPEN_TURNS[openForm(seats)]) : clock) + 30)) / 60));

/** Picks this close together go to the server as one, ms. Holding a button of the clock makes many. */
const SETTLES = 300;
/** Then the server has answered, and what it says counts. It may have refused. */
const ANSWERED = 2_000;

/** Shows a pick at once and sends it when the host pauses, or when this goes away. */
function useDraft(value: TableSettings, send: (next: TableSettings) => void) {
  const [draft, setDraft] = useState<TableSettings | null>(null);
  const unsent = useRef<TableSettings | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined), latest = useRef(send);
  latest.current = send;
  const flush = () => {
    clearTimeout(timer.current);
    if (unsent.current) latest.current(unsent.current);
    unsent.current = null;
  };
  useEffect(() => flush, []);
  const change = (next: TableSettings) => {
    clearTimeout(timer.current);
    setDraft(unsent.current = next);
    timer.current = setTimeout(() => { flush(); timer.current = setTimeout(() => setDraft(null), ANSWERED); }, SETTLES);
  };
  return [draft ?? value, change] as const;
}

/** The host changes the table from the waiting room. */
export function TableSettingsDialog({ value: agreed, taken, onChange, onClose }: { value: TableSettings; taken: number; onChange(next: TableSettings): void; onClose(): void }) {
  const t = text.menus.table, [value, change] = useDraft(agreed, onChange);
  return (
    <Dialog label={t.settings} onClose={onClose}>
      <h2 className="title">{t.settings}</h2>
      <TableForm value={value} onChange={change} taken={taken} />
      <p className="quiet centre">{about(value)}{taken > 2 && <><br />{t.taken(taken)}</>}</p>
      <Button look="gold" onClick={onClose}>{t.done}</Button>
    </Dialog>
  );
}
