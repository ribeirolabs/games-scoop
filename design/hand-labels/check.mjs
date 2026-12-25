/** Do the names say the right thing, while real cards are moved? node design/hand-labels/check.mjs [folder for pictures of the page] */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), out = process.argv[2], file = `file://${join(here, 'dist/index.html')}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' }), bad = [];
const is = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); console.log(ok ? 'ok ' : 'BAD', what, ok ? '' : `${JSON.stringify(got)} not ${JSON.stringify(want)}`); if (!ok) bad.push(what); };
const open = async (width, height, query, more) => { const page = await browser.newPage({ viewport: { width, height }, ...more }); page.on('pageerror', (e) => bad.push(String(e)) && console.log('BAD', e)); await page.goto(file + query); await page.waitForFunction(() => [...look.stages].some((s) => s.scene?.at)); await page.waitForTimeout(500); return page; };
const names = (page, board = 0) => page.evaluate((b) => [...look.stages][0].scene.names(b), board);
const set = async (page, fn, v) => { await page.evaluate(([f, x]) => look[f](x), [fn, v]); await page.waitForTimeout(250); };
/** Drag a card by name to a spot, with the mouse. */
async function drag(page, card, spot) {
  const [from, to] = await page.evaluate(([c, s]) => { const stage = [...look.stages][0], { scene } = stage, r = stage.canvas.getBoundingClientRect(), k = r.width / stage.W, b = scene.bodies.get(c), a = scene.at, row = s < 3 ? 0 : s < 8 ? 1 : 2, col = s < 3 ? s - 1 : ((s - 3) % 5) - 2, one = scene.cards.boards[0], ref = one.findIndex((x, i) => x && (i < 3 ? 0 : i < 8 ? 1 : 2) === row), rb = scene.bodies.get(one[ref]), rcol = ref < 3 ? ref - 1 : ((ref - 3) % 5) - 2; return [[r.left + b.x * k, r.top + b.y * k], [r.left + (a.boardX[0] + col * 64 * a.boardScale) * k, r.top + rb.ty * k]]; }, [card, spot]);
  await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(from[0], from[1] - 20, { steps: 3 }); await page.mouse.move(...to, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(400);
}
for (const [w, h] of [[393, 793], [375, 553], [1280, 800]]) for (const option of ['a', 'b', 'c']) {
  const page = await open(w, h, `?bare&option=${option}`), at = `${w}x${h} ${option}:`;
  is(`${at} as made`, await names(page), ['Pair', 'Straight', 'Three of a kind']);
  await set(page, 'setWhen', 'full'); is(`${at} full rows only`, await names(page), [null, 'Straight', null]); await set(page, 'setWhen', 'made');
  await drag(page, '3h', 12); is(`${at} full house after a drag`, await names(page), ['Pair', 'Straight', 'Full house']);
  await drag(page, '4c', 2); is(`${at} middle card moved to the top: the straight is gone`, await names(page), ['Pair', null, 'Full house']);
  await page.close();
}
{
  const page = await open(393, 793, '?bare&cards=foul');
  is('a foul is named like anything else', await names(page), ['Three of a kind', 'Pair', 'High card']);
  await set(page, 'setHigh', 'no'); is('high card can be silent', await names(page), ['Three of a kind', 'Pair', null]); await set(page, 'setHigh', 'yes');
  await set(page, 'setWords', 'long'); is('longer words', await names(page), ['Three aces', 'Pair of kings', 'Queen high']);
  await page.getByRole('button', { name: 'Set hand' }).click(); await page.waitForTimeout(900);
  if (out) await page.screenshot({ path: join(out, 'waiting.png') });
  await set(page, 'setCards', 'empty'); is('nothing placed, nothing said', await names(page), [null, null, null]);
  await page.close();
}
if (out) {
  const phone = await open(393, 740, '', { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await phone.screenshot({ path: join(out, 'page-phone.png') });
  await phone.getByRole('button', { name: 'More' }).click(); await phone.screenshot({ path: join(out, 'page-more.png') });
  is('no sideways scroll', await phone.evaluate(() => document.querySelector('.sheet').scrollWidth <= innerWidth), true);
  const desk = await open(1440, 900, ''); await desk.screenshot({ path: join(out, 'page-desk.png') });
  await set(desk, 'setSize', 'computer'); await set(desk, 'setWho', 'two'); await desk.waitForTimeout(600); await desk.screenshot({ path: join(out, 'page-desk2.png') });
}
await browser.close();
console.log(bad.length ? `${bad.length} wrong` : 'all right'); process.exitCode = bad.length ? 1 : 0;
