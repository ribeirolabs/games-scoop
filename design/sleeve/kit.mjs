/** What the pictures of the mixed idea share. The game's real dev pages, with their layout changed on the way to the browser, and the new parts drawn over them. The game's code is not touched. */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
export const art = process.argv[2], HOME = process.env.URL ?? 'http://localhost:5205/';
export const src = (n) => `data:image/png;base64,${readFileSync(join(art, `${n}.png`)).toString('base64')}`;
export const at = (x, y, w, h, more = '', inside = '') => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${more}">${inside}</div>`;
export const card = (n, x, y, w, turn = 0, more = '') => `<img src="${src(n)}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${(w * 62) / 42}px;image-rendering:pixelated;transform:rotate(${turn}deg);${more}">`;
export const words = (x, y, w, t, more = '') => `<p style="position:absolute;margin:0;left:${x}px;top:${y}px;width:${w}px;text-align:center;white-space:nowrap;${more}">${t}</p>`;
/** Pixels from rows of text. */
export const bits = (rows, px, ink) => { const w = Math.max(...rows.map((r) => r.length)); return `<svg width="${w * px}" height="${rows.length * px}" viewBox="0 0 ${w} ${rows.length}" shape-rendering="crispEdges" style="display:block">${rows.map((r, y) => [...r].map((c, x) => (ink[c] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${ink[c]}"/>` : '')).join('')).join('')}</svg>`; };
const S = ['...#...', '..###..', '.#####.', '#######', '##.#.##', '..###..'], H = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const D = ['...#...', '..###..', '.#####.', '.#####.', '..###..', '...#...'], C = ['..###..', '..###..', '#######', '#######', '...#...', '..###..'];
const pair = (a, b, x, y) => a.map((r, i) => `${r.replaceAll('#', x)}..${b[i].replaceAll('#', y)}`);
/** Four suits. On a light plate in their own colours, in the dark all quiet. */
const SUITS = [...pair(S, H, 's', 'h'), '', ...pair(D, C, 'd', 'c')];
const A = ['.###.', '#...#', '#####', '#...#', '#...#'], DOWN = ['..#..', '..#..', '#####', '.###.', '..#..'];
const TWO = ['####.', '...#.', '####.', '#....', '####.'];
/** Ace to two. */
const NEXT = ['..#..', '...#.', '#####', '...#.', '..#..'];
const RANK = A.map((r, i) => `${r}.${NEXT[i]}.${TWO[i]}`);
/** The sort keys: two of them, with the table showing between. The lit one is how the hand lies. `on` is null just after the deal. */
export const SORT = { w: 134, h: 44 };
export function sorts(x, y, on, h = SORT.h) {
  const cell = (what, left, w) => { const lit = on === what, ink = lit ? { s: '#1c1226', h: '#c42f3a', d: '#2f62c0', c: '#1f8a4c', '#': '#1c1226' } : { s: '#f6ead0', h: '#f6ead0', d: '#f6ead0', c: '#f6ead0', '#': '#f6ead0' };
    return at(left, y, w, h - 4, `display:grid;place-items:center;background:${lit ? '#f6ead0' : '#3a2c4a'};box-shadow:0 4px ${lit ? '#c9a97c' : '#241a30'}`, bits(what === 'suit' ? SUITS : RANK, what === 'suit' ? 2 : 3, ink)); };
  return cell('suit', x, 60) + cell('rank', x + 68, 66);
}
/** The run's points along the table's edge. Marks at 20, 45 and 75. */
export const MARKS = [20, 45, 75];
export function meter(y, w, points, { left = 0 } = {}) {
  const long = w - 30, x = (p) => left + Math.round((long * Math.min(p, 75)) / 75), fill = x(points), next = MARKS.find((m) => m > points);
  return at(left, y, w, 15, 'background:#5a2c1c', at(0, 0, w, 3, 'background:#a35a2a')) + at(left, y + 4, fill - left, 8, 'background:#f2b63c;box-shadow:inset 0 3px #ffd070')
    + MARKS.map((m) => plate(x(m), y - 4, m, points, next)).join('');
}
/** One mark: its number, or the sign of the special cards once it is passed. */
export function plate(x, y, m, points, next) {
  const won = m <= points, near = m === next;
  return at(x, y, 30, 23, `box-sizing:border-box;display:grid;place-items:center;font-size:20px;line-height:1;background:${won ? '#ffd070' : '#17101f'};color:${won ? '#1c1226' : near ? '#ffd070' : '#a798b4'};border:3px solid ${won ? '#a8661f' : near ? '#f2b63c' : '#a35a2a'}`, won ? bits(['...#...', '..###..', '.##.##.', '..###..', '...#...'], 2, { '#': '#8a4f14' }) : m);
}
export const menu = (x, y, s = 46) => at(x, y, s, s, 'background:#3a2c4a;display:grid;place-items:center', bits(['########', '........', '........', '########', '........', '........', '########'], 3, { '#': '#f6ead0' }).replace('viewBox', 'viewBox'));
/** gold: ready. plain: can be pressed. dark: cannot. */
export const button = (x, y, w, h, t, kind = 'plain', size = 25) => { const [b, c, s] = { gold: ['#f2b63c', '#1c1226', '#a8661f'], plain: ['#3a2c4a', '#f6ead0', '#241a30'], dark: ['#3a2c4a', '#a798b4', '#241a30'] }[kind]; return at(x, y, w, h, `display:flex;align-items:center;justify-content:center;white-space:nowrap;background:${b};color:${c};box-shadow:0 -4px ${b},0 4px ${s};font-size:${size}px`, t); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const sparks = (x, y, from, to, n) => Array.from({ length: n }, () => { const a = rnd() * 6.283, d = from + rnd() * (to - from), s = [4, 4, 6, 8][Math.floor(rnd() * 4)]; return `<i style="position:absolute;left:${Math.round(x + Math.cos(a) * d)}px;top:${Math.round(y + Math.sin(a) * d)}px;width:${s}px;height:${s}px;background:${['#ffd070', '#f2b63c', '#f6ead0', '#ff9a7a'][Math.floor(rnd() * 4)]}"></i>`; }).join('');
export const rays = (x, y, r, alpha = 0.2) => `<svg style="position:absolute;left:0;top:0;width:100%;height:100%" shape-rendering="crispEdges">${Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 6.283, b = a + 0.2; return `<polygon fill="#ffd070" opacity="${alpha}" points="${x},${y} ${x + Math.cos(a) * r},${y + Math.sin(a) * r} ${x + Math.cos(b) * r},${y + Math.sin(b) * r}"/>`; }).join('')}</svg>`;
/** An iPhone's own parts. */
const phone = (w, h) => words(34, 21, 70, '14:06', 'font:600 17px -apple-system,Helvetica,Arial,sans-serif') + at(w / 2 - 63, 11, 126, 37, 'border-radius:20px;background:#000') + at(w / 2 - 70, h - 13, 140, 5, 'border-radius:3px;background:#f6ead0');

export const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
const swap = async (page, file, changes) => page.route(new RegExp(`/${file.replaceAll('.', '\\.')}(\\?|$)`), async (route) => {
  const got = await route.fetch(); let body = await got.text();
  for (const [a, b] of changes) { if (a instanceof RegExp ? !a.test(body) : !body.includes(a)) throw new Error(`${file}: not found: ${a}`); body = body.replace(a, b); }
  await route.fulfill({ response: got, body });
});
/** A picture of a dev page. `over` gets the size and where the game put things, in pixels. */
const waiting = []; let running = 0;
/** Four at a time: more and the deals are not done in time. */
export async function shot(what) {
  if (running >= 4) await new Promise((go) => waiting.push(go));
  running++;
  try { return await one(what); } finally { running--; waiting.shift()?.(); }
}
async function one({ w = 393, h = 852, safe = [59, 34], hash, taps = [], over, layout = [], wait = 6500, css = '', scale = 2, frame = true, act, texts = [], deal = [], solo = [] }) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: true, isMobile: w < 900 });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  if (layout.length) await swap(page, 'layout.ts', layout);
  if (solo.length) await swap(page, 'solo.demo.tsx', solo);
  if (deal.length) await swap(page, 'table.demo.tsx', deal);
  await swap(page, 'en.ts', [['Hold your hand to fill the rest', ''], ...texts]);
  await page.goto(`${HOME}#/${hash}`);
  await page.addStyleTag({ content: `.tb{padding:${safe[0]}px 0 ${safe[1]}px!important}${css}` });
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  await page.waitForTimeout(wait);
  for (const [x, y] of taps) { await page.mouse.click(x, y); await page.waitForTimeout(700); }
  if (act) await act(page);
  const box = await page.evaluate(() => Object.fromEntries(['.tb-you', '.tb-guide', '.tb-bar', '.tb-status', '.tb-set'].map((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return [q.slice(4), r && { x: r.x, y: r.y, w: r.width, h: r.height }]; }).concat([['hand', window.handBox]])));
  if (box.hand) { box.hand.y += safe[0]; } box.top = safe[0];
  await page.evaluate((html) => document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;inset:0;z-index:99;overflow:hidden;color:#f6ead0;font:20px/1.1 'Jersey 10'">${html}</div>`), over(box, w, h) + (frame && safe[0] ? phone(w, h) : ''));
  await page.waitForTimeout(300);
  const png = await page.screenshot(); await page.close();
  if (errors.length) console.log(hash, errors);
  return `data:image/png;base64,${png.toString('base64')}`;
}
/** Several pictures on one page, with words above each. */
export async function sheet(path, title, about, items, { columns = items.map((i) => `${i.w ?? 393}px`).join(' '), width, scale = 1.5 } = {}) {
  const wide = width ?? columns.split(' ').reduce((s, c) => s + parseInt(c), 0) + 35 * (columns.split(' ').length - 1) + 80;
  const page = await browser.newPage({ viewport: { width: wide, height: 400 }, deviceScaleFactor: scale });
  await page.goto(`${HOME}#/dev/table?bare=1`); await page.waitForTimeout(1500);
  await page.evaluate((html) => { document.documentElement.style.height = document.body.style.height = 'auto'; document.body.style.overflow = 'visible'; document.body.innerHTML = html; }, `<div style="padding:36px 40px 40px;font:26px/1.15 'Jersey 10';color:#f6ead0"><h1 style="font:56px/1 'Jacquard 24';margin:0">${title}</h1><p style="color:#cdb9d8;margin:10px 0 28px">${about}</p><div style="display:grid;grid-template-columns:${columns};gap:36px 35px;align-items:start">${items.map(({ t, l, img, w = 393, html }) => `<div style="display:flex;flex-direction:column"><p style="margin:0;font-size:34px">${t}</p><p style="color:#cdb9d8;margin:6px 0 16px;min-height:2.3em;font-size:24px">${l}</p>${html ?? `<img src="${img}" style="width:${w}px;display:block">`}</div>`).join('')}</div></div>`);
  await page.waitForTimeout(600); await page.screenshot({ path, fullPage: true }); await page.close();
}
