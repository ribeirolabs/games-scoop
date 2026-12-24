import { onSettings, settings, type RoomId } from '../settings.ts';
import { aquarium } from './places/aquarium.ts';
import { backRoom } from './places/backRoom.ts';
import { booth } from './places/booth.ts';
import { cabin } from './places/cabin.ts';
import { hut } from './places/hut.ts';
import { laundromat } from './places/laundromat.ts';
import { nightTrain } from './places/nightTrain.ts';
import { rooftop } from './places/rooftop.ts';
import type { Room } from './types.ts';

/** The places the table can stand in. When they open is in src/xp/xp.ts, their names in the texts. */
export const ROOMS: Record<RoomId, Room> = {
  'back-room': backRoom, 'night-train': nightTrain, laundromat, 'mountain-hut': hut, aquarium, 'ships-cabin': cabin, 'projection-booth': booth, rooftop,
};
/** The one in use. Scenes ask on every frame, so a change shows at once. */
export const room = (): Room => ROOMS[settings().room];

/** For what is drawn in HTML: the waiting room's table, the solo results, and around the notch. */
function dress(): void {
  const { tone, wall, front, rim, rimLow, scenery } = room(), { style } = document.documentElement;
  const looks = { table: tone.base, ink: tone.label, wall, front, floor: tone.base, rim, 'rim-low': rimLow };
  for (const [name, c] of Object.entries(looks)) if (scenery) style.setProperty(`--room-${name}`, c); else style.removeProperty(`--room-${name}`);
}
if (typeof document !== 'undefined') {
  dress();
  onSettings(dress);
}
