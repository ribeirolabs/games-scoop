import { text } from './text/index.ts';

/** Owned by the menus session. */
export function App() {
  return <h1 style={{ font: "96px 'Jacquard 24'", textAlign: 'center', paddingTop: '20vh' }}>{text.title}</h1>;
}
