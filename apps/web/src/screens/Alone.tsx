import { parseCards } from 'poker-hands';
import { CARDS_OPTIONS, hasSpecials, SOLO_RUN, type Cards } from '@scoop/rules';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Close, Forward } from '../art/icons.tsx';
import { useSettings } from '../settings.ts';
import { chooseCards, chooseSpecial, lastGame, openGames, readRecords, resetRecords, runInProgress, useAnyRecords, useCards, useSolo, useSpecial } from '../solo/records.ts';
import { GAMES, isOpen, OPEN_CARDS, unitOf, type Game, type Mode } from '../solo/run.ts';
import { text } from '../text/index.ts';
import { BackLink, Button, ButtonLink, CardImg, CardRow, Choice, Dialog, Page, useMedia } from '../ui/index.ts';
import './alone.css';
import { goFromStep, openHere, useStep } from './router.ts';

/** What there is to pick from. Special cards make another mode of it, not another game. */
const KINDS = ['one', 'two', 'open'] as const;
type Kind = (typeof KINDS)[number];
const MODES: Record<Kind, { plain: Mode; special?: Mode }> = { one: { plain: 'one', special: 'sleeve' }, two: { plain: 'two' }, open: { plain: 'open', special: 'opensleeve' } };
const modesOf = (kind: Kind): Mode[] => Object.values(MODES[kind]);
const kindOf = (mode: Mode): Kind => KINDS.find((kind) => modesOf(kind).includes(mode))!;

const t = text.menus.alone;
const NAME = { one: t.one, two: t.two, open: t.openFace }, SAY = { one: t.oneSay, two: t.twoSay, open: t.openSay };
const pathOf = ({ mode, cards }: Game) => (isOpen(mode) ? `#/alone/${mode}` : `#/alone/${mode}/${cards}`);
/** null in open face, where nobody chose them. */
const cardsOf = ({ mode, cards }: Game) => (isOpen(mode) ? null : cards);
/** "hand 3/10" when it can be carried on. */
function whereIs(game: Game): string | null {
  const run = runInProgress(game);
  return run && t.at[unitOf(game.mode)](run.hand, run.of);
}
function openSay(kind: Kind): string | null {
  const [game, ...more] = openGames(modesOf(kind));
  return !game ? null : more.length ? t.openMany(more.length + 1) : t.open(cardsOf(game), hasSpecials(game.mode), whereIs(game)!);
}

/** First which game. What it asks comes over the page, from below on a phone and in the middle elsewhere. */
export function Alone() {
  useSolo();
  const [kind, setKind] = useState<Kind | null>(() => KINDS.find((k) => k === openHere()) ?? null);
  const last = lastGame(), at = last && whereIs(last), what = last && t.what(NAME[kindOf(last.mode)], cardsOf(last), hasSpecials(last.mode));
  // The browser's Forward opens it again.
  useEffect(() => {
    const look = () => { const here = KINDS.find((k) => k === openHere()); if (here) setKind(here); };
    addEventListener('popstate', look);
    return () => removeEventListener('popstate', look);
  }, []);
  const open = (next: Kind) => {
    // On what is open in it. Otherwise it is as it was left.
    const [game] = openGames(modesOf(next));
    if (game && !isOpen(game.mode)) chooseCards(game.cards);
    if (game && next !== 'two') chooseSpecial(next, hasSpecials(game.mode));
    setKind(next);
  };
  const close = () => {
    setKind(null);
    // Not every browser gives a button the keyboard when it is pressed, so nor does the sheet give it back.
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`.game[data-game=${kind}]`)?.focus({ preventScroll: true }));
  };
  return (
    <Page back={<BackLink />} title={t.title} className="alone">
      <div className="games">
        {KINDS.map((k) => {
          const run = openSay(k);
          return (
            <Button key={k} className="game" data-game={k} aria-haspopup="dialog" onClick={() => open(k)}>
              <Picture kind={k} />
              <span className="game-foot"><span><span className="game-name">{NAME[k]}</span> <span className={run ? 'gold-text' : 'pink'}>{run ?? SAY[k]}</span></span><Forward /></span>
            </Button>
          );
        })}
      </div>
      <ResetRecords />
      {last && what && (
        <div className="again"><ButtonLink to={pathOf(last)} look="gold" height={60}><span><span className="again-what">{at ? t.carryOn : t.again}</span> <small>{at ? t.whatAt(what, at) : what}</small></span></ButtonLink></div>
      )}
      {kind && <Asks key={kind} kind={kind} onClose={close} />}
    </Page>
  );
}

const row = parseCards('Ks Qh 8d Jc Ah'), kings = parseCards('Kc Ks Kd'), run = parseCards('9d 8c 7s');
const full = [parseCards('Qs Qd 4c'), parseCards('9d 8c 7s 6d 5c'), parseCards('Ah Jh 8h 6h 3h')], second = [parseCards('As 9c 4s'), parseCards('Js Jd 5s 5d Tc'), parseCards('Kc Ks Kd 2s 2d')], begun = [parseCards('Qs'), parseCards('9d 8c'), parseCards('Kh Jh')];
const spots = (n: number) => Array.from({ length: n }, (_, i) => <i key={i} className="spot" />);
/** A row that is full, two of them, or one still being filled. Whole boards where there is room, three cards where there is little. */
function Picture({ kind }: { kind: Kind }) {
  const boards = useMedia('(min-width: 900px) and (min-height: 500px)'), few = useMedia('(max-height: 720px)') && !boards;
  if (boards) {
    return (
      <span className={`pic boards ${kind}`} aria-hidden>
        {(kind === 'one' ? [full] : kind === 'two' ? [full, second] : [begun]).map((rows, i) => (
          <span key={i} className="board">{rows.map((cards, at) => <span key={at} className="board-row">{cards.map((card) => <CardImg key={card} card={card} />)}{spots([3, 5, 5][at]! - cards.length)}</span>)}</span>
        ))}
      </span>
    );
  }
  return (
    <span className={`pic ${kind}${few ? ' few' : ''}`} aria-hidden>
      {kind === 'one' ? <CardRow cards={few ? row.slice(0, 3) : row} gap={2} />
        : kind === 'two' ? <><CardRow cards={few ? kings.slice(0, 2) : kings} gap={few ? 0 : 2} /><CardRow cards={few ? run.slice(0, 2) : run} gap={few ? 0 : 2} /></>
          : <><CardRow cards={run.slice(0, 2)} gap={2} />{spots(few ? 1 : 3)}</>}
    </span>
  );
}

/** How long it takes to go down. As in alone.css. */
const DOWN = 150;
/** Only what this game asks. The records and the button are about exactly what is lit. */
function Asks({ kind, onClose }: { kind: Kind; onClose(): void }) {
  useSolo();
  const chosen = useCards(), one = useSpecial('one'), face = useSpecial('open'), { lessMotion } = useSettings();
  const special = kind === 'one' ? one : kind === 'open' && face, cards: Cards = kind === 'open' ? OPEN_CARDS : chosen;
  const { plain, special: withThem } = MODES[kind], mode = special ? withThem! : plain, game = { mode, cards }, at = whereIs(game), said = openSay(kind);
  const isOpenWith = (more: Partial<Game>) => runInProgress({ ...game, ...more }) !== null && t.openRun;
  const records = readRecords(cards), best: [string, number | null, boolean?][] = mode === 'two' ? [[t.bestRound, records.two.bestRound], [t.lastRun, records.two.lastRun, true]] : [[t.bestHand, records[mode].bestHand], [t.bestRun, records[mode].bestRun]];

  const [leaving, setLeaving] = useState(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const shut = () => {
    if (lessMotion) return onClose();
    setLeaving(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(onClose, DOWN);
  };
  useStep(shut, kind);
  return (
    <Dialog label={NAME[kind]} className={`asks${leaving ? ' leaving' : ''}`} onClose={shut}>
      <header><h2 tabIndex={-1} data-first>{NAME[kind]}</h2><button type="button" className="asks-close" aria-label={t.close} onClick={shut}><Close /></button></header>
      <div className="asks-say">
        <p className="pink">{SAY[kind]} {kind === 'open' && <br />}{t.runOf[unitOf(mode)](SOLO_RUN[mode])}{kind === 'open' && <> <a href="#/how/open">{t.openHow}</a></>}</p>
        {said && <p className="gold-text">{said}</p>}
      </div>
      <div className="asks-choices">
        {kind !== 'open' && <Ask say={t.cardsSay(cards)}><Choice label={t.cards} value={cards} options={CARDS_OPTIONS.map((n) => ({ value: n, label: String(n), mark: modesOf(kind).some((m) => isOpenWith({ mode: m, cards: n })) && t.openRun }))} onPick={chooseCards} /></Ask>}
        {kind !== 'two' && <Ask say={special ? t.specialSay : t.plainSay}><Choice label={t.kind} value={special} options={[{ value: false, label: t.plain, mark: isOpenWith({ mode: plain }) }, { value: true, label: t.special, mark: isOpenWith({ mode: withThem! }) }]} onPick={(on) => chooseSpecial(kind, on)} /></Ask>}
      </div>
      <div className="asks-end">
        <dl className="records">{best.map(([label, value, quiet]) => <div key={label}><dt>{label}</dt><dd className={value === null || quiet ? 'plain' : ''}>{value ?? <><span aria-hidden>–</span><span className="unseen">{t.none}</span></>}</dd></div>)}</dl>
        <ButtonLink to={pathOf(game)} onStep={() => goFromStep(pathOf(game))} look="gold" height={60}>{at ? t.carryOnAt(at) : t.start}</ButtonLink>
      </div>
    </Dialog>
  );
}
const Ask = ({ say, children }: { say: string; children: ReactNode }) => <div className="ask">{children}<p className="quiet" role="status">{say}</p></div>;

/** Only there when there is something to reset. */
function ResetRecords() {
  const any = useAnyRecords(), [asking, setAsking] = useState(false);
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
