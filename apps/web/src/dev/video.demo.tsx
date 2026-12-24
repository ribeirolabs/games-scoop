import type { Card } from 'poker-hands';
import { App } from '../App.tsx';
import type { Net } from '../contracts.ts';
import { NetContext } from '../screens/net.ts';
import { changeSettings, type RoomId } from '../settings.ts';
import { findBest } from '../solo/best.ts';
import { filmNet, toSpots, type FilmTable } from './filmNet.ts';

/**
 * The app, for the film (apps/social/video.ts). Open it at `#/dev/video`, then go to any route.
 * What to play online comes from `localStorage['video']`.
 */
const wanted = localStorage.getItem('video');
const net: Net = wanted ? filmNet(JSON.parse(wanted) as FilmTable) : { online: false, createTable: async () => '', peekTable: async () => null, joinTable: () => { throw new Error('No table'); } };
/** For the player: what a good hand would be. Nothing on the screen ever uses it. */
Object.assign(window, { film: { room: (room: RoomId) => changeSettings({ room }), best: (dealt: Card[], boards: number) => findBest(dealt, boards).boards.map((b) => toSpots(b)) } });

export default function VideoDemo() {
  return <NetContext value={net}><App /></NetContext>;
}
