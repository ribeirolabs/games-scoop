import { FACES, type SeatView } from '@scoop/protocol';
import { expect, it, vi } from 'vitest';
import { Stage } from '../../kit/index.ts';
import { randomRound, seeded } from './rounds.testkit.ts';
import { ShowdownScene } from './ShowdownScene.ts';

vi.mock('../../kit/sprites.ts', () => ({ loadSprites: async () => {}, sprite: () => ({}), faceSprite: () => ({}), cardCell: () => [0, 0, 1, 1] }));
vi.stubGlobal('cancelAnimationFrame', () => {});

// A canvas that takes every call and draws nothing.
const pen: object = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 50 }) : () => {}), set: () => true });
const canvas = { getContext: () => pen } as unknown as HTMLCanvasElement;

it('plays any round to the end, on the server’s points, and finishes once', async () => {
  const random = seeded(5);
  for (let n = 0; n < 60; n++) {
    const round = randomRound(random), { showdown } = round, absent = [0, 1, 2, 3].find((s) => !showdown.seats.includes(s));
    // now and then the one watching is away and was not dealt in
    const you = n % 5 === 0 && absent !== undefined ? absent : round.you, done = vi.fn(), said: string[] = [];
    // everyone at the table, dealt in or not
    const seats: SeatView[] = [0, 1, 2, 3].map((seat) => ({ seat, name: `P${seat}`, face: FACES[seat]!, connected: true, heldUntil: null, away: !showdown.seats.includes(seat), returning: false, ready: false, set: true, placed: 13, total: 0 }));
    const scene = new ShowdownScene({ showdown, seats, you, say: (t) => said.push(t), onDone: done }), stage = new Stage(canvas);
    stage.show(scene);
    for (let t = 0; t < 60 && !done.mock.calls.length; t++) await stage.advance(1000);
    await stage.advance(1000);
    expect(done, `round ${n}`).toHaveBeenCalledTimes(1);
    expect(scene.score, `round ${n}`).toBe(showdown.result.players[showdown.seats.indexOf(you)]?.points ?? 0);
    expect(said.at(-1)).toMatch(/^Round over/);
    expect(said.join()).not.toMatch(/undefined|NaN/);
  }
}, 60_000);
