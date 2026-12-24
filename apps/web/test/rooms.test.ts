import { describe, expect, it } from 'vitest';
import { contrast, FELT, luminance } from '../src/rooms/colour.ts';
import { ROOMS } from '../src/rooms/rooms.ts';
import { ROOM_IDS } from '../src/settings.ts';
import { text } from '../src/text/index.ts';

const rooms = ROOM_IDS.map((id) => ROOMS[id]);
const QUIET = '#cdb9d8', CORAL = '#ff9a7a', LIT = '#ffd070', CREAM = '#f6ead0';

describe('every place', () => {
  it('has a look, a name and its own id', () => {
    for (const id of ROOM_IDS) { expect(ROOMS[id].id).toBe(id); expect(text.menus.settings.rooms[id]).toBeTruthy(); }
    expect(rooms.filter((r) => !r.scenery).map((r) => r.id)).toEqual(['back-room']);
  });
  it('has a table exactly as light as the back room’s, so the cards are as easy to read', () => {
    for (const { id, tone } of rooms) for (const part of Object.keys(FELT) as (keyof typeof FELT)[]) {
      expect(Math.abs(contrast(CREAM, tone[part]) - contrast(CREAM, FELT[part])), `${id} ${part}`).toBeLessThan(0.1);
    }
  });
  it('keeps words readable on the table, on empty spots and beside the buttons', () => {
    for (const { id, tone, front, tray } of rooms) {
      for (const [on, words] of [[tone.lit, [tone.label, CREAM, QUIET, LIT, CORAL]], [tone.spot, [tone.label]], [front, [QUIET, CREAM, CORAL]], [tray, [QUIET, CREAM]]] as const) {
        for (const c of words) expect(contrast(c, on), `${id}: ${c} on ${on}`).toBeGreaterThan(4.5);
      }
    }
  });
  it('shows a lit spot as clearly as the back room does', () => {
    for (const { id, tone } of rooms) {
      expect(luminance(tone.spotOn), id).toBeGreaterThan(luminance(tone.spot) * 2);
      expect(contrast('#f2b63c', tone.lit), id).toBeGreaterThan(4.5); // the rim of a selected card
    }
  });
});
