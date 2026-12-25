/** Which version of the game this page is, and whether the site has a newer one. The build writes it into the page: see plugin.ts. */
export interface Version { commit: string; made: Date }

/** From "cc02376 2026-12-25T23:20:00+00:00". null when it is not one. */
export function readVersion(written: string | null | undefined): Version | null {
  const [commit = '', at = ''] = (written ?? '').split(' '), made = new Date(at);
  return commit && !Number.isNaN(made.getTime()) ? { commit, made } : null;
}
/** The same line, out of a page that is only text. */
export const versionIn = (page: string): string | null => /<meta name="version" content="([^"]*)"/.exec(page)?.[1] ?? null;

export type Newest = 'yes' | 'no' | 'unknown';
/** Asks the site itself, past every copy on the device. */
export async function isNewest(mine: string, ask: typeof fetch = fetch): Promise<Newest> {
  try {
    const r = await ask('./', { cache: 'no-store' }), theirs = r.ok ? versionIn(await r.text()) : null;
    return theirs === null ? 'unknown' : theirs === mine ? 'yes' : 'no';
  } catch {
    return 'unknown';
  }
}
