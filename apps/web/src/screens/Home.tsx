import type { CSSProperties } from 'react';
import { homeSpace } from '../art/homeLayout.ts';
import { HomeScene } from '../art/HomeScene.tsx';
import { Stamp } from '../art/icons.tsx';
import { CARDS_OPTIONS } from '@scoop/rules';
import { readRecords, useCards, useRecords } from '../solo/records.ts';
import { text } from '../text/index.ts';
import { ButtonLink, FaceImg, useSize } from '../ui/index.ts';
import { VersionNews } from '../version/VersionLine.tsx';
import { usePlayer } from './player.ts';
import { useNet } from './net.ts';

/** The scene says where it leaves room. The title and menu fit themselves into that. */
function layout(w: number, h: number) {
  const { shape, title, menu } = homeSpace(w, h), wide = shape === 'wide', small = wide && (menu.h < 480 || menu.w < 420);
  // 176 in the computer picture, 128 on the phone.
  const size = Math.floor(Math.min(small ? 88 : w < 560 ? 128 : 176, wide ? 999 : title.h * 0.8, w * (wide ? 0.3 : 0.32)) / 4) * 4;
  const style = {
    '--title': `${size}px`, '--title-h': `${title.h}px`, '--menu-y': `${menu.y}px`, '--menu-h': `${menu.h}px`, '--menu-w': `${menu.w}px`, '--menu-x': `${Math.max(24, Math.min(72, menu.w - 392))}px`,
  } as CSSProperties;
  return { wide, small, style, stamp: size >= 160 ? 4 : size >= 112 ? 3 : 2, tablet: !wide && w >= 560 };
}

export function Home() {
  const t = text.menus.home, { online } = useNet(), me = usePlayer(), cards = useCards();
  useRecords(cards);
  // An older record still shows when there is none yet with the number of cards you play now. It says which it is.
  const kept = [cards, ...CARDS_OPTIONS].find((n) => readRecords(n).one.bestHand !== null), bestHand = kept ? readRecords(kept).one.bestHand : null;
  const [box, size] = useSize<HTMLElement>();
  const at = size && layout(size.w, size.h), first = at?.small || !(at?.wide || at?.tablet) ? 56 : 64, second = first === 64 ? 56 : 48;
  return (
    <main ref={box} className={`front ${at?.wide ? 'wide' : 'tall'}${at?.small ? ' small' : ''}`} style={at?.style}>
      <HomeScene />
      {at && <>
        <div className="home-title"><h1>{text.title}</h1><Stamp pixel={at.stamp} label={text.menus.thirteen} /></div>
        <nav aria-label={t.menu}>
          {online ? <>
            <ButtonLink to="#/new" look="gold" height={first}>{t.friends}</ButtonLink>
            <div className="home-pair">
              <ButtonLink to="#/join" look="violet" height={second}>{t.join}</ButtonLink>
              <ButtonLink to="#/alone" look="violet" height={second}>{t.alone}</ButtonLink>
            </div>
          </> : <>
            <ButtonLink to="#/alone" look="gold" height={first}>{t.alone}</ButtonLink>
            <p className="home-note">{t.soloOnly}</p>
          </>}
          <div className="home-small">
            <a href="#/how">{t.how}</a>
            <a href="#/settings">{t.settings}</a>
          </div>
          {/* Last, or out of the row: nothing moves when it comes. */}
          <VersionNews />
        </nav>
        <a className="home-me" href="#/settings/you" aria-label={t.profile}>
          <span className="rim gold"><FaceImg face={me.face} size={2} /></span>
          <span><span>{me.name || text.common.you}</span>{bestHand !== null && <span className="quiet">{kept === cards ? t.best(bestHand) : t.bestWith(bestHand, kept!)}</span>}</span>
        </a>
      </>}
    </main>
  );
}
