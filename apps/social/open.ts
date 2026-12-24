import { fileURLToPath } from 'node:url';
import type { Browser, Page } from '@playwright/test';
import { DECK, shuffle } from 'poker-hands';
import { chance } from '../web/src/dev/chance.ts';
import type { Part } from './parts.ts';
import { GAME } from './picture.ts';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** What the device already has when a part opens. */
function keep(part: Part): Record<string, unknown> {
  const all: Record<string, unknown> = { 'scoop.player': ME, 'scoop.tables': ['K7Q2'], ...part.kept };
  if (part.table) all.video = part.table;
  if (part.solo) {
    const { mode, cards, done, bestHand, bestRun = null } = part.solo, name = (key: string) => (cards === 13 ? key : `${key}.${cards}`), n = mode === 'one' ? 1 : 2;
    const fake = done.map((points, i) => ({ id: `film-${i + 1}`, dealt: [], boards: [], points, bestBefore: bestHand }));
    const boards = Array.from({ length: n }, () => Array(13).fill(null));
    all[name(`scoop.solo.run.${mode}`)] = { version: 1, id: 'film', mode, cards, done: fake, deal: { id: `film-${done.length + 1}`, dealt: shuffle(DECK, chance(part.seed!)).slice(0, n * cards), boards }, bestRunBefore: null, over: false };
    all[name('scoop.solo.records')] = { one: { bestHand: mode === 'one' ? bestHand : null, bestRun }, two: { bestRound: mode === 'two' ? bestHand : null, lastRun: null } };
  }
  return all;
}
const ME = { name: 'You', face: 'you' };

/** The game, opened at a part and standing still: the clock moves only when told to. `broken` fills with errors from the page. */
export async function openPart(browser: Browser, url: string, part: Part, scale: number): Promise<{ page: Page; broken: string[] }> {
  const page = await browser.newPage({ viewport: { width: GAME.w, height: GAME.h }, deviceScaleFactor: scale, isMobile: true, hasTouch: true }), broken: string[] = [];
  page.on('pageerror', (e) => broken.push(e.message));
  await page.addInitScript({ path: here('clock.js') });
  await page.addInitScript(([all, seed]) => {
    if (localStorage.length) return;
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, JSON.stringify(value));
    let n = seed;
    crypto.getRandomValues = ((a: Uint32Array) => { for (let i = 0; i < a.length; i++) a[i] = n = (n * 48271) % 2147483647; return a; }) as never;
  }, [keep(part), (part.seed ?? 1) * 99991] as const);
  await page.goto(`${url}#/dev/video`);
  const ready = (test: () => boolean) => page.evaluate(test), tick = () => page.evaluate(() => (window as never as { filming: { step(ms: number, h: object): Promise<void> } }).filming.step(16, { x: 0, y: 0, down: false, seen: 0 }));
  for (let i = 0; !(await ready(() => !!document.querySelector('.home-title'))); i++) { if (i > 200 || broken.length) throw new Error(`${part.name}: ${broken[0] ?? 'nothing there'}`); await tick(); await new Promise((ok) => setTimeout(ok, 50)); }
  // The game waits for its first touch before it makes a sound. A key will do.
  await page.keyboard.press('Shift');
  await page.evaluate(() => document.querySelectorAll('.home-title').forEach((e) => e.classList.add('old')));
  await page.evaluate((to) => { location.hash = to; }, part.at);
  for (let i = 0; !(await ready(() => !document.querySelector('.old') && document.fonts.status === 'loaded' && [...document.images].every((m) => m.complete) && [...document.querySelectorAll('canvas')].every((c) => c.width !== 300))); i++) { if (i > 200 || broken.length) throw new Error(`${part.name}: ${broken[0] ?? 'did not open'}`); await tick(); await new Promise((ok) => setTimeout(ok, 30)); }
  return { page, broken };
}
