import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

/** Only for apps that show a link. The game never asks for it. */
const NOT_KEPT = 'social.png';

/** After the build, writes sw.js with the list of every file in it. A change to any file is a new version. */
export function offline(): Plugin {
  let out = '';
  return {
    name: 'scoop-offline',
    apply: 'build',
    configResolved(config) { out = resolve(config.root, config.build.outDir); },
    closeBundle() {
      const source = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== NOT_KEPT && !/^sw\.js$|\.(map|woff)$/.test(f.name)) // every browser with a service worker reads woff2
        .map((f) => relative(out, join(f.parentPath, f.name)).split(sep).join('/'))
        .sort();
      const hash = createHash('sha256').update(source);
      for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
      // Functions, so a $ in a file name is just a $.
      writeFileSync(join(out, 'sw.js'), source
        .replace("'__VERSION__'", () => JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace('__FILES__', () => JSON.stringify(files.filter((f) => f !== 'index.html'))));
    },
  };
}
