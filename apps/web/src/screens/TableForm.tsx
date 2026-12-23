import { CARDS_OPTIONS, cardsEach, CLOCK_OPTIONS, ROUNDS_OPTIONS, SEATS_OPTIONS, type TableSettings } from '@scoop/rules';
import { text } from '../text/index.ts';
import { Button, Choice, clockText, Dialog } from '../ui/index.ts';

const plain = <T extends number>(values: readonly T[]) => values.map((value) => ({ value, label: String(value) }));

/** What the host may choose. The options come from the rules, not from here. */
export function TableForm({ value, onChange, taken = 0 }: { value: TableSettings; onChange(next: TableSettings): void; taken?: number }) {
  const t = text.menus.table;
  return (
    <>
      <Choice label={t.rounds} value={value.rounds} options={plain(ROUNDS_OPTIONS)} onPick={(rounds) => onChange({ ...value, rounds })} />
      <Choice label={t.clock} value={value.clock} options={CLOCK_OPTIONS.map((s) => ({ value: s, label: clockText(s) }))} onPick={(clock) => onChange({ ...value, clock })} />
      <div className="choice-pair">
        <Choice label={t.seats} value={value.seats} options={plain(SEATS_OPTIONS)} disabled={(seats) => seats < taken} onPick={(seats) => onChange({ ...value, seats })} />
        <Choice label={t.cards} value={value.cards} options={plain(CARDS_OPTIONS)} onPick={(cards) => onChange({ ...value, cards })} />
        <p className="quiet" role="status">{t.cardsSay(value.cards, value.seats, cardsEach(value, value.seats))}</p>
      </div>
      <Choice label={t.bonuses} value={value.bonuses} options={[{ value: true, label: t.on }, { value: false, label: t.off }]} onPick={(bonuses) => onChange({ ...value, bonuses })} />
    </>
  );
}

/** From the design: every hand takes its whole clock, plus half a minute to watch. */
export const about = ({ rounds, clock }: TableSettings): string => text.menus.table.about(Math.round((rounds * (clock + 30)) / 60));

/** The host changes the table from the waiting room. Every pick is sent straight away. */
export function TableSettingsDialog({ value, taken, onChange, onClose }: { value: TableSettings; taken: number; onChange(next: TableSettings): void; onClose(): void }) {
  const t = text.menus.table;
  return (
    <Dialog label={t.settings} onClose={onClose}>
      <h2 className="title">{t.settings}</h2>
      <TableForm value={value} onChange={onChange} taken={taken} />
      <p className="quiet centre">{about(value)}{taken > 2 && <><br />{t.taken(taken)}</>}</p>
      <Button look="gold" onClick={onClose}>{t.done}</Button>
    </Dialog>
  );
}
