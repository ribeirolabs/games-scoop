import { expect, it, vi } from 'vitest';
import type { Stage } from '../../kit/index.ts';
import { signed } from '../../text/index.ts';
import { places, podium, standings } from './order.ts';
import { PodiumScene } from './PodiumScene.ts';
import { cases, ends } from './samples.ts';
import { StandingsScene } from './StandingsScene.ts';
import { nameOf } from './words.ts';

vi.mock('../../kit/sprites.ts', () => ({ sprite: () => null, faceSprite: () => null, loadSprites: async () => {}, faceUrl: () => '' }));

/** Real scenes on a stage that never waits, keeping what is written on it. */
function fakeStage(): { stage: Stage; written: string[] } {
  const written: string[] = [], g = new Proxy({}, { get: (_, k) => (k === 'measureText' ? (t: string) => ({ width: t.length * 9 }) : () => {}), set: () => true });
  const stage = new Proxy({ W: 390, H: 734, ox: 195, T: 1, bits: [], g, wait: async () => {}, text: (t: string) => written.push(t) } as object, {
    get: (o, k) => (k in o ? o[k as keyof typeof o] : () => {}),
  });
  return { stage: stage as Stage, written };
}

it.each(Object.entries(cases))('%s: the plates end on the server numbers, in order', async (_, { showdown, seats, you }) => {
  const { stage, written } = fakeStage(), rows = standings(showdown, seats);
  const scene = new StandingsScene(rows, seats, you, 'title', () => null, () => {});
  scene.enter(stage);
  await vi.waitFor(() => expect(scene.done).toBe(true));
  written.length = 0;
  scene.draw();
  const order = [...rows].sort((a, b) => b.total - a.total), place = places(order.map((r) => r.total));
  const names = written.filter((t) => rows.some((r) => nameOf(r, you) === t));
  expect(names).toHaveLength(rows.length);
  for (const [i, name] of names.entries()) {
    const r = rows.find((x) => nameOf(x, you) === name)!, at = written.indexOf(name), next = i + 1 < names.length ? written.indexOf(names[i + 1]!) - 1 : written.length;
    expect(r.total).toBe(order[i]!.total);
    expect(written[at - 1]).toBe(String(place[i]));
    expect(written.slice(at, next).at(-1)).toBe(signed(seats.find((s) => s.seat === r.seat)!.total));
  }
});

it.each(Object.entries(ends))('%s: every total is on the podium', async (_, { seats, you }) => {
  const { stage, written } = fakeStage(), scene = new PodiumScene(podium(seats), you, () => {});
  scene.enter(stage);
  scene.layout();
  await vi.waitFor(() => expect(scene.done).toBe(true));
  for (let i = 0; i < 200; i++) scene.step(1 / 120);
  written.length = 0;
  scene.draw();
  for (const s of seats) expect(written).toContain(signed(s.total));
});
