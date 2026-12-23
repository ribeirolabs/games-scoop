import { createTable, peek, readMessage, restoreTable, step, viewFor, wakeAt, type Table, type TableEvent } from '@scoop/engine';
import { CLOSED_ELSEWHERE, STILL_HERE, STILL_HERE_ANSWER, type ServerMessage, type TablePeek } from '@scoop/protocol';
import type { TableSettings } from '@scoop/rules';
import { DurableObject } from 'cloudflare:workers';
import { secureRandomInt } from 'poker-hands';
import type { Env } from './worker.ts';

/** Clients show they are still there every 25 seconds, or every minute in a hidden tab. One quieter than this has lost signal. */
const SILENT_MS = 75_000;
const SOCKETS_MAX = 20;
/** More messages than this in 5 seconds is not someone playing. */
const FLOOD = 100;

/** Kept with the socket, so it is still there after the object has slept. */
interface Tag { seat: number | null; heard: number }

/**
 * One table: sockets in, engine, views out. Stores the table after every change and keeps one alarm for the next thing due,
 * so it can sleep between messages. Nothing here may keep it awake: on the free plan, time awake and messages both count.
 * No rule of the game belongs here.
 */
export class TableObject extends DurableObject<Env> {
  private table: Table | null;
  private alarmAt: number | null = null;
  private counts = new WeakMap<WebSocket, { since: number; n: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.table = restoreTable(ctx.storage.kv.get('table'));
    // Answered by the runtime, without waking this object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(STILL_HERE, STILL_HERE_ANSWER));
  }

  /** false when the code is taken. */
  create(code: string, settings: TableSettings): boolean {
    if (this.table) return false;
    this.save(createTable(code, settings, { now: Date.now() }));
    return true;
  }

  peek(): TablePeek | null {
    return this.table && peek(this.table);
  }

  override async fetch(): Promise<Response> {
    if (!this.table) return new Response(null, { status: 404 });
    this.sweep();
    if (this.ctx.getWebSockets().length >= SOCKETS_MAX) return new Response(null, { status: 503 });
    const { 0: theirs, 1: ours } = new WebSocketPair();
    this.ctx.acceptWebSocket(ours);
    tag(ours, { seat: null, heard: Date.now() });
    return new Response(null, { status: 101, webSocket: theirs });
  }

  override async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    if (!this.table || this.isFlood(ws)) return this.close(ws, 1008);
    const { seat } = tagOf(ws), now = Date.now();
    tag(ws, { seat, heard: now });
    this.sweep();

    const message = readMessage(data);
    if (message?.type === 'ping') return send(ws, { type: 'pong', at: message.at, now });
    this.apply({ type: 'message', seat, message }, ws);
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    this.close(ws, 1000);
    this.sweep();
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    this.close(ws, 1011);
    this.sweep();
  }

  override async alarm(): Promise<void> {
    this.alarmAt = null;
    this.sweep();
    if (this.table) this.apply({ type: 'wake' });
  }

  private apply(event: TableEvent, from?: WebSocket): void {
    const now = Date.now();
    const out = step(this.table!, event, { now, randomInt: secureRandomInt });
    if (out.over) return this.forget();
    if (out.error) return void (from && send(from, { type: 'error', code: out.error }));
    this.save(out.table);
    if (from && out.welcome) {
      const { seat, token } = out.welcome;
      for (const other of this.ctx.getWebSockets()) if (other !== from && tagOf(other).seat === seat) this.close(other, CLOSED_ELSEWHERE);
      tag(from, { seat, heard: now });
      send(from, { type: 'welcome', token, seat, now });
    }
    if (from && out.left) this.close(from, 1000);
    if (!out.tell) return;
    for (const ws of this.ctx.getWebSockets()) {
      const { seat } = tagOf(ws);
      if (seat !== null) send(ws, { type: 'table', view: viewFor(out.table, seat), now });
    }
  }

  /**
   * Tell the engine about every seat whose connection is gone, went silent, or was lost while the object was down.
   * Runs when something happens anyway, never on a timer of its own.
   */
  private sweep(): void {
    const quiet = Date.now() - SILENT_MS, here = new Set<number | null>();
    for (const ws of this.ctx.getWebSockets()) {
      const { seat, heard } = tagOf(ws);
      if (Math.max(heard, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0) < quiet) this.close(ws, 1001);
      else here.add(seat);
    }
    const missing = this.table?.seats.filter((s) => s.connected && !here.has(s.seat)) ?? [];
    for (const { seat } of missing) this.apply({ type: 'drop', seat });
  }

  private save(table: Table): void {
    this.table = table;
    this.ctx.storage.kv.put('table', table);
    const at = wakeAt(table);
    if (at === this.alarmAt) return;
    this.alarmAt = at;
    void this.ctx.storage.setAlarm(at);
  }

  private forget(): void {
    this.table = null;
    this.alarmAt = null;
    for (const ws of this.ctx.getWebSockets()) {
      send(ws, { type: 'error', code: 'no-table' });
      this.close(ws, 1000);
    }
    void this.ctx.storage.deleteAlarm();
    void this.ctx.storage.deleteAll();
  }

  /** A closing socket can stay in the list for a while, so take its seat away first. */
  private close(ws: WebSocket, code: number): void {
    tag(ws, { seat: null, heard: 0 });
    try {
      ws.close(code);
    } catch {
      /* already closed */
    }
  }

  private isFlood(ws: WebSocket): boolean {
    const now = Date.now();
    let count = this.counts.get(ws);
    if (!count || now - count.since > 5_000) this.counts.set(ws, (count = { since: now, n: 0 }));
    return ++count.n > FLOOD;
  }
}

const tagOf = (ws: WebSocket): Tag => (ws.deserializeAttachment() as Tag | null) ?? { seat: null, heard: 0 };
const tag = (ws: WebSocket, value: Tag): void => ws.serializeAttachment(value);

function send(ws: WebSocket, message: ServerMessage): void {
  try {
    ws.send(JSON.stringify(message));
  } catch {
    /* It is closing. The next sweep notices. */
  }
}
