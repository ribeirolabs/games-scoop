import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { devices, expect, test, type Page } from '@playwright/test';
import { DECK, parseCards } from 'poker-hands';
import { preview, type PreviewServer } from 'vite';
import { en } from '../web/src/text/en.ts';

/** The picture of a result, in the built game: a hand is set, told, and shared in every way a device allows. */
let site: PreviewServer, url = '';
test.beforeAll(async () => {
  site = await preview({ root: fileURLToPath(new URL('../web', import.meta.url)), preview: { port: 0 }, logLevel: 'error' });
  url = site.resolvedUrls!.local[0]!;
});
test.afterAll(() => site?.close());
test.use({ ...devices['iPhone 13'], defaultBrowserType: undefined });

const HANDS = { one: ['4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd'], two: ['4c 4s 2c Ts Th Td 7c 7h Ks Kh Kd Qs Qd', 'Jc Jd 3h 5c 6d 7s 8c 9d 2h 5h 8h 9h Jh'] };
interface Asked { files: { name: string; type: string; w: number; h: number }[]; keys: string[]; at: number; active: boolean }
type Sheet = 'sends' | 'closes' | 'stays open' | 'refuses' | 'none';
interface Spy { asked: Asked[]; tapped: number; made: number; done: number }
const spy = (page: Page) => page.evaluate(() => (window as unknown as { spy: Spy }).spy);
const share = (page: Page) => page.getByRole('button', { name: en.share.aloud }), says = (page: Page) => page.locator('.share-news');

/** A hand with every card placed, on a device with this share sheet. Set, and told. */
async function told(page: Page, sheet: Sheet, mode: 'one' | 'two' = 'one'): Promise<void> {
  const boards = HANDS[mode].map((h) => parseCards(h)), used = boards.flat(), dealt = [...used, ...DECK.filter((c) => !used.includes(c)).slice(0, 2 * boards.length)];
  const run = { version: 1, id: 'test', mode, cards: 15, done: [], deal: { id: 'test-1', dealt, boards }, bestRunBefore: null, over: false };
  await page.addInitScript(({ run, mode, sheet }) => {
    if (!localStorage.getItem('scoop.xp')) localStorage.setItem(`scoop.solo.run.${mode}.15`, JSON.stringify(run));
    const spy: Spy = { asked: [], tapped: 0, made: 0, done: 0 };
    Object.assign(window, { spy });
    addEventListener('click', () => { spy.tapped = performance.now(); }, true);
    const make = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...of) { spy.made++; const [then, ...how] = of; make.call(this, (blob) => { spy.done++; then(blob); }, ...how); };
    const put = (name: string, value: unknown) => Object.defineProperty(navigator, name, { value, configurable: true });
    if (sheet === 'none') { put('share', undefined); put('canShare', undefined); return; }
    let open = false;
    put('canShare', (data: ShareData) => !!data.files?.length);
    put('share', async (data: ShareData) => {
      const at = performance.now(), active = navigator.userActivation.isActive;
      if (open) throw new DOMException('One is open', 'InvalidStateError');
      const files = await Promise.all(data.files!.map(async (f) => { const { width: w, height: h } = await createImageBitmap(f); return { name: f.name, type: f.type, w, h }; }));
      spy.asked.push({ files, keys: Object.keys(data), at, active });
      if (sheet === 'closes') throw new DOMException('Closed', 'AbortError');
      if (sheet === 'refuses') throw new DOMException('Not here', 'NotAllowedError');
      if (sheet === 'stays open') { open = true; await new Promise(() => {}); }
    });
  }, { run, mode, sheet });
  await page.goto(`${url}#/alone/${mode}/15`);
  const set = page.getByRole('button', { name: mode === 'one' ? en.arrange.set : en.arrange.setBoth, exact: true });
  await expect(set).toBeEnabled();
  await expect(share(page)).toHaveCount(0);
  await set.click();
  await page.locator('.result').waitFor();
  // Not before the last row is told.
  expect(await page.evaluate(() => !!document.querySelector('.share') && !document.querySelector('.result.done'))).toBe(false);
  await page.locator('.result.done').waitFor();
  await expect(share(page)).toBeVisible();
}
/** The picture is made, not only begun. That takes a second on a slow phone. */
const ready = (page: Page) => expect.poll(async () => (await spy(page)).done).toBe(1);

test('the share sheet gets one picture, at once, also offline and on a slow phone', async ({ page, context }) => {
  const devtools = await context.newCDPSession(page);
  await devtools.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await told(page, 'sends');
  await context.setOffline(true);
  await ready(page);
  await page.waitForTimeout(500);
  await share(page).click();
  await expect.poll(async () => (await spy(page)).asked.length).toBe(1);
  const { asked: [it], tapped } = await spy(page);
  expect(it).toMatchObject({ files: [{ name: 'scoop.png', type: 'image/png', w: 1080, h: 1350 }], keys: ['files'], active: true });
  console.log(`from the tap to the share sheet, at a quarter of the speed: ${(it!.at - tapped).toFixed(1)} ms`);
  expect(it!.at - tapped).toBeLessThan(200);
  await expect(says(page)).toBeEmpty();
});

test('a tap before the picture is ready waits for it, and two hands go too', async ({ page }) => {
  await page.addInitScript(() => {
    const make = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...of) { setTimeout(() => make.apply(this, of), 700); };
  });
  await told(page, 'sends', 'two');
  await share(page).click();
  await share(page).click();
  await expect.poll(async () => (await spy(page)).asked.length).toBe(1);
  await page.waitForTimeout(300);
  expect(await spy(page)).toMatchObject({ made: 1, asked: [{ files: [{ w: 1080, h: 1350 }] }] });
});

test('closing the sheet says nothing, and neither does a second tap while it is open', async ({ page, context }) => {
  await told(page, 'closes');
  await ready(page);
  await share(page).click();
  await expect.poll(async () => (await spy(page)).asked.length).toBe(1);
  await expect(says(page)).toBeEmpty();

  const other = await context.newPage();
  await other.addInitScript(() => localStorage.clear());
  await told(other, 'stays open');
  await ready(other);
  await share(other).click();
  await expect.poll(async () => (await spy(other)).asked.length).toBe(1);
  await share(other).click();
  await other.waitForTimeout(300);
  await expect(says(other)).toBeEmpty();
  expect((await spy(other)).asked).toHaveLength(1);
  await expect(other.getByRole('button', { name: en.solo.next.one })).toBeEnabled();
});

for (const sheet of ['none', 'refuses'] as const) test(`copies the picture: share sheet ${sheet}`, async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await told(page, sheet);
  await ready(page);
  await share(page).click();
  await expect(says(page)).toHaveText(en.share.copied);
  expect(await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read(), { width, height } = await createImageBitmap(await item!.getType('image/png'));
    return [width, height];
  })).toEqual([1080, 1350]);
  await expect(says(page)).toBeEmpty(); // it goes by itself
});

test('downloads the picture where nothing else works', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await told(page, 'none');
  await ready(page);
  const [file] = await Promise.all([page.waitForEvent('download'), share(page).click()]);
  expect(file.suggestedFilename()).toBe('scoop.png');
  const png = readFileSync(await file.path());
  expect([png.subarray(0, 8).toString('hex'), png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(['89504e470d0a1a0a', 1080, 1350]);
  await expect(says(page)).toHaveText(en.share.saved);
});

test('twenty shares are one picture, and leave nothing behind', async ({ page, context }) => {
  await told(page, 'sends');
  await ready(page);
  const devtools = await context.newCDPSession(page);
  await devtools.send('Performance.enable');
  const heap = async () => { await devtools.send('HeapProfiler.collectGarbage'); return (await devtools.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize')!.value / 1e6; };
  const before = await heap();
  for (let i = 1; i <= 20; i++) {
    await share(page).click();
    await expect.poll(async () => (await spy(page)).asked.length).toBe(i);
  }
  const after = await heap();
  console.log(`memory before and after 20 shares: ${before.toFixed(1)} and ${after.toFixed(1)} MB`);
  expect((await spy(page)).made).toBe(1);
  expect(after - before).toBeLessThan(5);
});
