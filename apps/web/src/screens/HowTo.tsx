import { useEffect, useRef, useState, type ReactNode } from 'react';
import { parseCards } from 'poker-hands';
import { CARDS_OF, POINTS, SLEEVE, SPECIAL_MODES } from '@scoop/rules';
import { spriteUrl } from '../kit/sprites.ts';
import { signed, text } from '../text/index.ts';
import { cameFrom, HOW_PARTS, replace, stepBack, type HowPart } from './router.ts';
import { BackLink, Button, ButtonLink, CardRow, Choice, Page, usePhone } from '../ui/index.ts';

const dealt = [parseCards('Qd 8h 3h 7s Ah'), parseCards('4c 9d Jh 5c Qs'), parseCards('6d 2s 8c Kc 6h')];
const top = parseCards('Qs Qd 4c'), straight = parseCards('9d 8c 7s 6d 5c'), flush = parseCards('Ah Jh 8h 6h 3h');

const five = [parseCards('Qs'), parseCards('9d 9c'), parseCards('Kh Jh')], more = parseCards('Qd 5h 3c');

export function HowTo({ part }: { part: HowPart }) {
  const t = text.menus.how, phone = usePhone(), open = part === 'open';
  const [step, setStep] = useState(0);
  const steps = open ? t.openSteps : t.steps, alone = open ? '#/alone/open' : '#/alone/one';
  const pictures: ReactNode[] = open ? [
    five.map((row) => <CardRow key={row[0]} cards={row} gap={2} />),
    ([[t.comes, more], [t.placed, more.slice(0, 2)], [t.out, more.slice(2)]] as const).map(([label, row]) => <div key={label} className="how-beats"><span>{label}</span><CardRow cards={row} gap={2} /></div>),
    [top, straight, flush].map((row) => <CardRow key={row[0]} cards={row} gap={2} />),
  ] : [
    dealt.map((row) => <CardRow key={row[0]} cards={row} gap={2} />),
    ([[t.pair, top], [t.straight, straight], [t.flush, flush]] as const).map(([label, row]) => <div key={label} className="how-beats"><span>{label}</span><CardRow cards={row} gap={2} /></div>),
    <div key="points" className="how-points">
      {([[top, POINTS.row], [straight, POINTS.row], [flush, -POINTS.row]] as const).map(([row, points]) => <div key={row[0]}><CardRow cards={row} gap={2} /><span className={points < 0 ? 'down' : 'up'}>{signed(points)}</span></div>)}
    </div>,
  ];
  const last = step === pictures.length - 1, foot = useRef<HTMLElement>(null);
  // Next makes way for two buttons. Hand the keyboard to the one in its place.
  useEffect(() => { if (last && document.activeElement === document.body) foot.current?.querySelector<HTMLElement>('.gold')?.focus(); }, [last]);
  return (
    <Page back={<BackLink onStep={cameFrom()?.startsWith('#/alone') ? stepBack : undefined} />} title={t.title} className="how">
      <Choice label={t.which} value={part} options={HOW_PARTS.map((p) => ({ value: p, label: t[p] }))} onPick={(next) => { setStep(0); replace(next === 'closed' ? '#/how' : `#/how/${next}`); }} />
      {part === 'special' ? <SpecialCards phone={phone} /> : <>
      <div className="how-steps">
        {steps.map(({ title, say }, i) => (!phone || i === step) && (
          <section key={title} className="how-step" aria-live={phone ? 'polite' : undefined}>
            <div className="how-picture">{pictures[i]}</div>
            <div><h2>{title}</h2><p>{say}</p></div>
          </section>
        ))}
      </div>
      {phone ? (
        <footer className="foot" ref={foot}>
          <div className="dots">{steps.map((_, i) => <button key={i} type="button" aria-label={t.step(i + 1)} aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)}><span /></button>)}</div>
          {last ? <div className="buttons"><ButtonLink to="#/points">{t.points}</ButtonLink><ButtonLink to={alone} look="gold">{t.tryIt}</ButtonLink></div>
            : <Button look="gold" onClick={() => setStep(step + 1)}>{t.next}</Button>}
        </footer>
      ) : (
        <footer className="how-foot buttons">
          <ButtonLink to="#/points">{t.points}</ButtonLink>
          <ButtonLink to={alone} look="gold">{t.tryIt}</ButtonLink>
        </footer>
      )}
      </>}
    </Page>
  );
}

/** Every special card there is, game by game: this is where to look one up. */
function SpecialCards({ phone }: { phone: boolean }) {
  const t = text.menus.how;
  return (
    <>
      <p className="how-special">{t.specialSay(SLEEVE.held)}</p>
      {SPECIAL_MODES.map((mode) => (
        <section key={mode} className="how-cards" aria-label={text.sleeve.games[mode]}>
          <h2>{text.sleeve.games[mode]}</h2>
          <ul>
            {CARDS_OF[mode].map((card) => (
              <li key={card}><img src={spriteUrl(`special-${card}`)} alt="" draggable={false} /><div><h3>{text.sleeve.cards[card].name}</h3><p>{text.sleeve.cards[card].does}</p></div></li>
            ))}
          </ul>
        </section>
      ))}
      <footer className={phone ? 'foot' : 'how-foot buttons'}><ButtonLink to="#/alone" look="gold">{t.tryIt}</ButtonLink></footer>
    </>
  );
}
