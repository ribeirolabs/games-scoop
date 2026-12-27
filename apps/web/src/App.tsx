import { useEffect, useLayoutEffect, useRef } from 'react';
import { stayAwake } from './kit/awake.ts';
import { playLobby } from './kit/music.ts';
import { useSettings } from './settings.ts';
import { text } from './text/index.ts';
import { Alone } from './screens/Alone.tsx';
import { Solo, TableRoute } from './screens/Game.tsx';
import { Home } from './screens/Home.tsx';
import { HowTo } from './screens/HowTo.tsx';
import { Join } from './screens/Join.tsx';
import { NewTable } from './screens/NewTable.tsx';
import { PointsPage } from './screens/Points.tsx';
import { parseRoute, useHash, type Route } from './screens/router.ts';
import { SettingsPage } from './screens/SettingsPage.tsx';
import { hold } from './sync/sync.ts';
import './screens/screens.css';

function screenOf(route: Route) {
  switch (route.name) {
    case 'home': return <Home />;
    case 'new': return <NewTable />;
    case 'join': return <Join />;
    case 'table': return <TableRoute key={route.code} code={route.code} />;
    case 'alone': return route.mode ? <Solo key={`${route.mode} ${route.cards}`} mode={route.mode} cards={route.cards} /> : <Alone />;
    case 'how': return <HowTo part={route.part} />;
    case 'points': return <PointsPage />;
    case 'settings': return <SettingsPage page={route.page} />;
  }
}
const titles: Partial<Record<Route['name'], string>> = {
  new: text.menus.table.fresh, join: text.menus.join.title, alone: text.menus.alone.title, how: text.menus.how.title, points: text.menus.points.title, settings: text.menus.settings.title,
};

export function App() {
  const hash = useHash(), route = parseRoute(hash), { lessMotion } = useSettings();
  const root = useRef<HTMLDivElement>(null), last = useRef<Route['name'] | null>(null);
  const playing = route.name === 'table' || (route.name === 'alone' && route.mode !== null);
  useLayoutEffect(() => hold(playing), [playing]);
  useEffect(() => (playing ? stayAwake() : undefined), [playing]);
  useEffect(() => playLobby(), []); // a game puts its own music before it
  useEffect(() => {
    const name = route.name === 'table' ? text.menus.join.table(route.code) : route.name === 'settings' && route.page ? text.menus.settings.pages[route.page] : titles[route.name];
    document.title = name ? `${name}, ${text.title}` : text.title;
    // A new screen starts from its top, for the keyboard too. Not on the first load, and Settings and How to play see to it between their own pages.
    if (last.current && !((last.current === 'settings' || last.current === 'how') && last.current === route.name)) root.current?.focus();
    last.current = route.name;
  }, [hash]);
  return <div ref={root} className={`app${lessMotion ? ' less-motion' : ''}`} tabIndex={-1}>{screenOf(route)}</div>;
}
