import { FELT } from '../colour.ts';
import type { Room } from '../types.ts';

/** Where it all started. The scenes draw it by hand, as they always have. */
export const backRoom: Room = { id: 'back-room', tone: FELT, wall: '#17101f', front: '#17101f', tray: '#22182e', rim: '#a35a2a', rimLow: '#5a2c1c', scenery: null };
