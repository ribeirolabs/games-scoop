import { execFileSync } from 'node:child_process';
import type { Plugin } from 'vite';

/** The build writes which commit it is into the page, not into the code: files that did not change keep their names. Nothing without git. */
export function version(): Plugin {
  return {
    name: 'scoop-version',
    apply: 'build',
    transformIndexHtml() {
      try {
        const content = execFileSync('git', ['log', '-1', '--abbrev=7', '--format=%h %cI'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        return [{ tag: 'meta', attrs: { name: 'version', content }, injectTo: 'head' as const }];
      } catch {
        return [];
      }
    },
  };
}
