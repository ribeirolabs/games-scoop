import { text } from '../text/index.ts';
import { ButtonLink, FaceImg, HomeScene, usePhone, useWide } from '../ui/index.ts';
import { spriteUrl } from '../kit/sprites.ts';
import { usePlayer } from './player.ts';
import { useNet, useRecords } from './plugs.ts';

export function Home() {
  const t = text.menus.home, { online } = useNet(), me = usePlayer(), { bestHand } = useRecords();
  const wide = useWide(), phone = usePhone(), second = phone ? 48 : 56;
  return (
    <main className="home">
      <HomeScene className="home-scene" />
      <div className="home-title">
        <h1>{text.title}</h1>
        <img src={spriteUrl('seal')} width={wide ? 64 : 48} height={wide ? 120 : 90} alt={text.menus.thirteen} />
      </div>
      <nav aria-label={t.menu}>
        {online ? <>
          <ButtonLink to="#/new" look="gold" height={phone ? 56 : 64}>{t.friends}</ButtonLink>
          <div className="home-pair">
            <ButtonLink to="#/join" look="violet" height={second}>{t.join}</ButtonLink>
            <ButtonLink to="#/alone" look="violet" height={second}>{t.alone}</ButtonLink>
          </div>
        </> : <>
          <ButtonLink to="#/alone" look="gold" height={phone ? 56 : 64}>{t.alone}</ButtonLink>
          <p className="home-note">{t.soloOnly}</p>
        </>}
        <div className="home-small">
          <a href="#/how">{t.how}</a>
          <a href="#/settings">{t.settings}</a>
        </div>
      </nav>
      <a className="home-me" href="#/settings" aria-label={t.profile}>
        <span className="rim gold"><FaceImg face={me.face} size={2} /></span>
        <span><span>{me.name || text.common.you}</span>{bestHand !== null && <span className="quiet">{t.best(bestHand)}</span>}</span>
      </a>
    </main>
  );
}
