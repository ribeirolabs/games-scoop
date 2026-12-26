import { fileURLToPath } from 'node:url';
import { preview, type PreviewServer } from 'vite';

/** The built game. Vite calls the whole process "production" for it, and the next spec file, in the same process, would then get a game without its `#/dev` pages. */
export async function previewSite(): Promise<PreviewServer> {
  const was = process.env.NODE_ENV, site = await preview({ root: fileURLToPath(new URL('../web', import.meta.url)), preview: { port: 0 }, logLevel: 'error' });
  if (was === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = was;
  return site;
}
