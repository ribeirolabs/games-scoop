/** Builds the whole prototype into one file, dist/index.html: node design/environments/build.mjs. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), web = join(here, '../../apps/web');
const need = createRequire(join(web, 'package.json'));
const { build } = await import(need.resolve('vite')), { default: react } = await import(need.resolve('@vitejs/plugin-react'));

/** The game's screens make their own scenes. Here they get ours, which add the surroundings. */
const swap = {
  name: 'swap-scenes', enforce: 'pre',
  resolveId(id, from = '') {
    if (id === './TableScene.ts' && from.endsWith('ArrangeScreen.tsx')) return join(here, 'src/envTable.js');
    if (id === './showdown/ShowdownScene.ts' && from.endsWith('ShowdownScreen.tsx')) return join(here, 'src/envShow.js');
    if (from.startsWith(join(here, 'src')) && /^(react|@fontsource|@scoop|poker-hands)/.test(id)) return this.resolve(id, join(web, 'src/main.tsx'), { skipSelf: true });
    return null;
  },
};
const { output } = (await build({
  configFile: false, root: here, logLevel: 'warn', plugins: [swap, react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false, rollupOptions: { input: join(here, 'src/main.jsx') } },
}));
const js = output.filter((o) => o.type === 'chunk').map((o) => o.code).join('\n');
let css = output.filter((o) => o.fileName.endsWith('.css')).map((o) => o.source).join('\n');
// Every browser this runs on takes woff2, so the older copies of the fonts can go.
css = css.replace(/,\s*url\(["']?data:font\/woff;[^)]*\)\s*format\(["']?woff["']?\)/g, '');
const page = readFileSync(join(here, 'page.html'), 'utf8')
  .replace('</head>', () => `<style>${css}</style>\n</head>`)
  .replace('</body>', () => `<script type="module">${js.replaceAll('</script', '<\\/script')}</script>\n</body>`);
mkdirSync(join(here, 'dist'), { recursive: true });
writeFileSync(join(here, 'dist/index.html'), page);
console.log(`dist/index.html ${(page.length / 1024).toFixed(0)} KB, ${output.filter((o) => o.type === 'chunk').length} script`);
