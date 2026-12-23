import { once } from 'node:events';
import { createServer as createProxy } from 'node:http';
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
    proxy: undefined as { server: string } | undefined,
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

/** The same, to a site on the internet: a proxy for one browser. Goes through HTTPS_PROXY where there is one. */
export async function wireTo(site: string): Promise<Wire> {
  const open = new Set<Socket>(), way = process.env.HTTPS_PROXY ? new URL(process.env.HTTPS_PROXY) : null;
  let up = true;
  const server = createProxy((_, answer) => { answer.writeHead(405).end(); });
  server.on('connection', (near: Socket) => {
    if (!up) return near.destroy();
    open.add(near);
    near.on('error', () => {});
    near.on('close', () => open.delete(near));
  });
  server.on('connect', ({ url: target = '' }, near: Socket, first: Buffer) => {
    const { hostname, port } = new URL(`https://${target}`);
    const far = way ? connect(Number(way.port || 80), way.hostname) : connect(Number(port || 443), hostname);
    open.add(far);
    far.on('error', () => {});
    far.on('close', () => { open.delete(far); near.destroy(); });
    near.on('close', () => far.destroy());
    far.on('connect', () => {
      if (way) far.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n\r\n`);
      else near.write('HTTP/1.1 200 OK\r\n\r\n');
      far.write(first);
      near.pipe(far);
      far.pipe(near);
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const cut = () => {
    up = false;
    for (const s of open) s.destroy();
  };
  return {
    url: new URL('/', site).href,
    proxy: { server: `http://127.0.0.1:${(server.address() as AddressInfo).port}` },
    cut,
    mend() { up = true; },
    close() {
      cut();
      server.close();
    },
  };
}
