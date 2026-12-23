import { parseCards } from 'poker-hands';
import { SOLO_RUN } from '@scoop/rules';
import type { ReactNode } from 'react';
import { runInProgress, useRecords } from '../solo/records.ts';
import { text } from '../text/index.ts';
import { BackLink, ButtonLink, CardRow, Page, useWide } from '../ui/index.ts';

const top = parseCards('Qs Qd 4c'), straight = parseCards('9d 8c 7s 6d 5c'), flush = parseCards('Ah Jh 8h 6h 3h');
const board = [top, straight, flush];
const second = [parseCards('As 9c 4s'), parseCards('Js Jd 5s 5d Tc'), parseCards('Kc Ks Kd 2s 2d')];

export function Alone() {
  const t = text.menus.alone, wide = useWide(), { one, two } = useRecords();
  const start = (mode: 'one' | 'two') => <ButtonLink to={`#/alone/${mode}`} look="gold" height={wide ? 56 : 48}>{runInProgress(mode) ? t.carryOn : wide ? t.start : t.startShort}</ButtonLink>;
  return (
    <Page back={<BackLink />} title={t.title} className="alone">
      <div className="modes">
        <section className="mode">
          <div className="mode-cards">
            {wide ? <><CardRow cards={top} size={1.5} gap={5} /><CardRow cards={flush} size={1.5} gap={5} /></> : <CardRow cards={parseCards('Ks Qh Jd Ac')} size={1.5} gap={6} />}
          </div>
          <Mode name={t.one} say={wide ? t.oneSay(SOLO_RUN.one) : t.oneShort(SOLO_RUN.one)} records={wide ? [[t.bestHand, one.bestHand], [t.bestRun, one.bestRun]] : [[t.bestRun, one.bestRun]]}>{start('one')}</Mode>
        </section>
        <section className="mode">
          <div className="mode-cards two">
            {wide ? [board, second].map((rows, i) => <div key={i}>{rows.map((row) => <CardRow key={row[0]} cards={row} gap={2} />)}</div>)
              : <><CardRow cards={parseCards('Kc Ks Kd')} gap={4} /><CardRow cards={parseCards('9d 8c 7s')} gap={4} /></>}
          </div>
          <Mode name={t.two} say={wide ? t.twoSay(SOLO_RUN.two) : t.twoShort(SOLO_RUN.two)} records={wide ? [[t.bestRound, two.bestRound], [t.lastRun, two.lastRun, true]] : [[t.bestRound, two.bestRound]]}>{start('two')}</Mode>
        </section>
      </div>
    </Page>
  );
}

function Mode({ name, say, records, children }: { name: string; say: string; records: [string, number | null, boolean?][]; children: ReactNode }) {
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
