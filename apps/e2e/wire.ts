import { once } from 'node:events';
import { connect, createServer, type AddressInfo, type Socket } from 'node:net';

/**
 * One player's own way to the server. Cutting it kills what is open and lets nothing new through,
 * as a phone in a tunnel would. The browser's own offline switch leaves open sockets alone, so it cannot do this.
 */
export async function wire(port: number) {
  const open = new Set<Socket>();
  let up = true;
  const server = createServer((near) => {
    if (!up) return near.destroy();
    const far = connect(port, '127.0.0.1');
    for (const [a, b] of [[near, far], [far, near]] as const) {
      open.add(a);
      a.on('error', () => {});
      a.on('close', () => { open.delete(a); b.destroy(); });
      a.pipe(b);
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    cut() {
      up = false;
      for (const s of open) s.destroy();
    },
    mend() { up = true; },
    close() {
      this.cut();
      server.close();
    },
  };
}
export type Wire = Awaited<ReturnType<typeof wire>>;
