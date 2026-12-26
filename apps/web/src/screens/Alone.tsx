import { parseCards } from 'poker-hands';
import { CARDS_OPTIONS, SOLO_RUN, type Special } from '@scoop/rules';
import { useState, type ReactNode } from 'react';
import { spriteUrl } from '../kit/sprites.ts';
import { chooseCards, chooseSpecial, resetRecords, runInProgress, useAnyRecords, useCards, useRecords, useSpecial } from '../solo/records.ts';
import { cardsIn, GAMES, isOpen, OPEN_CARDS, type Mode as Kind } from '../solo/run.ts';
import { text } from '../text/index.ts';
import { BackLink, Button, ButtonLink, CardRow, Choice, Dialog, Page, useWide } from '../ui/index.ts';

const top = parseCards('Qs Qd 4c'), straight = parseCards('9d 8c 7s 6d 5c'), flush = parseCards('Ah Jh 8h 6h 3h');
const board = [top, straight, flush];
const second = [parseCards('As 9c 4s'), parseCards('Js Jd 5s 5d Tc'), parseCards('Kc Ks Kd 2s 2d')];

export function Alone() {
  const t = text.menus.alone, wide = useWide(), cards = useCards(), special = useSpecial('one'), { two, ...all } = useRecords(cards), kind = special ? 'sleeve' : 'one', one = all[kind], openSpecial = useSpecial('open'), openKind = openSpecial ? 'opensleeve' : 'open', face = useRecords(OPEN_CARDS)[openKind];
  const open = CARDS_OPTIONS.filter((n) => n !== cards && (['one', 'sleeve', 'two'] as const).some((mode) => runInProgress({ mode, cards: n })));
  const start = (mode: Kind) => <ButtonLink to={isOpen(mode) ? `#/alone/${mode}` : `#/alone/${mode}/${cards}`} look="gold" height={wide ? 56 : 48}>{runInProgress({ mode, cards: isOpen(mode) ? OPEN_CARDS : cards }) ? t.carryOn : wide ? t.start : t.startShort}</ButtonLink>;
  return (
    <Page back={<BackLink />} title={t.title} className="alone">
      <div className="alone-cards">
        <Choice label={t.cards} value={cards} options={CARDS_OPTIONS.map((n) => ({ value: n, label: String(n) }))} onPick={chooseCards} />
        <p className="quiet" role="status">{t.cardsSay(cards)}{open.map((n) => ` ${t.open(n)}`)}</p>
      </div>
      <div className="modes">
        <section className="mode mode-kinds">
          <div className="mode-cards">
            {(wide ? flush : parseCards('Ks Qh Jd Ac')).slice(0, special ? 3 : 5).map((card) => <CardRow key={card} cards={[card]} size={1.5} />)}
            {special && <SpecialPair of={['look', 'change']} />}
          </div>
          <Mode name={t.one} say={(wide ? t.oneSay : t.oneShort)(cardsIn({ mode: 'one', cards }), SOLO_RUN.one)} records={wide ? [[t.bestHand, one.bestHand], [t.bestRun, one.bestRun]] : [[t.bestRun, one.bestRun]]}>
            <Kind special={special} onPick={(on) => chooseSpecial('one', on)} />
            {start(kind)}
          </Mode>
        </section>
        <section className="mode">
          <div className="mode-cards two">
            {wide ? [board, second].map((rows, i) => <div key={i}>{rows.map((row) => <CardRow key={row[0]} cards={row} gap={2} />)}</div>)
              : <><CardRow cards={parseCards('Kc Ks Kd')} gap={4} /><CardRow cards={parseCards('9d 8c 7s')} gap={4} /></>}
          </div>
          <Mode name={t.two} say={(wide ? t.twoSay : t.twoShort)(cardsIn({ mode: 'two', cards }), SOLO_RUN.two)} records={wide ? [[t.bestRound, two.bestRound], [t.lastRun, two.lastRun, true]] : [[t.bestRound, two.bestRound]]}>{start('two')}</Mode>
        </section>
        <section className="mode mode-kinds">
          <div className="mode-cards">
            {(wide ? parseCards('9d 8c 7s Ks Qh') : parseCards('Qs Qh 5d')).slice(0, openSpecial ? 3 : 5).map((card) => <CardRow key={card} cards={[card]} size={1.5} />)}
            {openSpecial && <SpecialPair of={['slip', 'rewind']} />}
          </div>
          <Mode name={t.openFace} say={<>{(wide ? t.openSay : t.openShort)(SOLO_RUN.open)} <a href="#/how/open">{t.openHow}</a></>} records={wide ? [[t.bestHand, face.bestHand], [t.bestRun, face.bestRun]] : [[t.bestRun, face.bestRun]]}>
            <Kind special={openSpecial} onPick={(on) => chooseSpecial('open', on)} />
            {start(openKind)}
          </Mode>
        </section>
      </div>
      <ResetRecords />
    </Page>
  );
}

const SpecialPair = ({ of }: { of: [Special, Special] }) => <div className="special-pair" aria-hidden="true">{of.map((card) => <img key={card} src={spriteUrl(`special-${card}`)} alt="" draggable={false} />)}</div>;
/** With or without special cards, for a game that can have them. */
const Kind = ({ special, onPick }: { special: boolean; onPick(special: boolean): void }) => {
  const t = text.menus.alone;
  return <Choice label={t.kind} value={special} options={[{ value: false, label: t.plain }, { value: true, label: t.special }]} onPick={onPick} />;
};

/** Only there when there is something to reset. */
function ResetRecords() {
  const t = text.menus.alone, any = useAnyRecords(), [asking, setAsking] = useState(false);
  if (!any) return null;
  const open = GAMES.some((game) => runInProgress(game));
  const reset = () => {
    setAsking(false);
    resetRecords();
    // The button that asked is gone now, so the keyboard goes back to the page.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('main.alone')?.focus({ preventScroll: true }));
  };
  return (
    <>
      <button type="button" className="reset-records" onClick={() => setAsking(true)}>{t.reset}</button>
      {asking && (
        <Dialog label={t.resetAsk} onClose={() => setAsking(false)}>
          <h2 className="title">{t.resetAsk}</h2>
          <p className="quiet">{t.resetSay}{open && ` ${t.resetKeeps}`}</p>
          <div className="buttons"><Button onClick={reset}>{t.resetYes}</Button><Button look="gold" data-first onClick={() => setAsking(false)}>{t.keep}</Button></div>
        </Dialog>
      )}
    </>
  );
}

function Mode({ name, say, records, children }: { name: string; say: ReactNode; records: [string, number | null, boolean?][]; children: ReactNode }) {
  return (
    <>
      <div className="mode-text"><h2>{name}</h2><p className="pink">{say}</p></div>
      <dl className="records">
        {records.map(([label, value, plain]) => <div key={label}><dt>{label}</dt><dd className={value === null || plain ? 'plain' : ''}>{value ?? text.menus.alone.none}</dd></div>)}
      </dl>
      {children}
    </>
  );
}
