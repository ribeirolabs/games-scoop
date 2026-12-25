import { expect, test, vi } from 'vitest';
import { text } from '../src/text/index.ts';
import { isNewest, readVersion, versionIn } from '../src/version/version.ts';

const LINE = 'cc02376 2026-12-25T23:20:00+00:00', page = (v: string) => `<head><meta charset="utf-8" /><meta name="version" content="${v}"></head>`;
const site = (body: string, ok = true) => vi.fn(async () => new Response(body, { status: ok ? 200 : 500 }));

test('reads the version the build wrote', () => {
  expect(readVersion(LINE)).toEqual({ commit: 'cc02376', made: new Date('2026-12-25T23:20:00Z') });
  for (const bad of [null, undefined, '', 'cc02376', 'cc02376 soon']) expect(readVersion(bad)).toBeNull();
  expect(versionIn(page(LINE))).toBe(LINE);
  expect(versionIn('<head></head>')).toBeNull();
});
test('says whether the site has another one, and does not guess', async () => {
  expect(await isNewest(LINE, site(page(LINE)))).toBe('yes');
  expect(await isNewest(LINE, site(page('1234567 2026-12-26T10:00:00+00:00')))).toBe('no');
  expect(await isNewest(LINE, site(page(LINE), false))).toBe('unknown');
  expect(await isNewest(LINE, site('Sign in to this wifi'))).toBe('unknown');
  expect(await isNewest(LINE, vi.fn(async () => { throw new TypeError('no network'); }))).toBe('unknown');
});
test('never from a copy the browser kept', async () => {
  const ask = site(page(LINE));
  await isNewest(LINE, ask);
  expect(ask).toHaveBeenCalledWith('./', { cache: 'no-store' });
});
test('has the date and the commit in it', () => expect(text.version.version(new Date(2026, 11, 25, 9, 5), 'cc02376')).toBe('Version 25 Dec 2026, 09:05 (cc02376)'));
