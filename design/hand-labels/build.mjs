/** Builds the whole prototype into one file, dist/index.html: node design/hand-labels/build.mjs. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), web = join(here, '../../apps/web'), src = join(here, 'src');
const need = createRequire(join(web, 'package.json'));
const { build } = await import(need.resolve('vite')), { default: react } = await import(need.resolve('@vitejs/plugin-react'));

/** The few lines of the game that an option needs different. The game's own files stay as they are. Fails loudly when a line is gone. */
const EDITS = {
  'table/layout.ts': [
    ['export const PITCH_Y = 93;', `import { layOut } from '${join(src, 'options.js')}';\nexport let PITCH_Y = 93;\n/** Room for a label under the bottom row, and how big a card may be on a phone. */\nlet FOOT = 0, WIDEST = Infinity;`],
    ['const ROWS = PITCH_Y * 2 + CH;', 'let ROWS = PITCH_Y * 2 + CH;'],
    ['return input.W >= WIDE_FROM ? wide(input) : tall(input);', `return layOut((o: { pitch: number; foot: number; widest: number }) => {
    PITCH_Y = o.pitch; FOOT = o.foot; WIDEST = o.widest; ROWS = PITCH_Y * 2 + CH + FOOT;
    return input.W >= WIDE_FROM ? wide(input) : tall(input);
  }, input);`],
    ['widest = Math.min(1.25, (W - 24) / FIVE);', 'widest = Math.min(1.25, (W - 24) / FIVE, WIDEST);'],
    ['(PITCH_Y * 2 + CH / 2) * l.boardScale + 6)', '(PITCH_Y * 2 + CH / 2 + FOOT) * l.boardScale + 6)'],
  ],
  'table/TableScene.ts': [
    ['at.labels ? 292 : 160 * k + 80', 'at.labels ? 292 : 160 * k + 80 + this.reach()'],
    ['if (!at.tabs && !this.isSet) drawThing(', 'if (!at.tabs && !this.isSet && !this.side()) drawThing('],
    ['drawThing(stage, x + Math.min(', 'drawThing(stage, x + this.thingSide() * Math.min('],
  ],
};
const ours = {
  name: 'hand-labels', enforce: 'pre',
  resolveId(id, from = '') {
    if (id === './TableScene.ts' && from.endsWith('ArrangeScreen.tsx')) return join(src, 'labelTable.js');
    if (from.startsWith(src) && /^(react|@fontsource|@scoop|poker-hands)/.test(id)) return this.resolve(id, join(web, 'src/main.tsx'), { skipSelf: true });
    return null;
  },
  transform(code, id) {
    const edits = Object.entries(EDITS).find(([file]) => id.endsWith(file))?.[1];
    if (!edits) return null;
    for (const [from, to] of edits) {
      if (code.split(from).length !== 2) throw new Error(`${id} has changed, not found once: ${from}`);
      code = code.replace(from, () => to);
    }
    return code;
  },
};
const { output } = (await build({
  configFile: false, root: here, logLevel: 'warn', plugins: [ours, react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false, rollupOptions: { input: join(src, 'main.jsx') } },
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
