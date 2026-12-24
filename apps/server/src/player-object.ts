import { AHEAD_MAX, EMPTY_DAYS, fits, KEPT_DAYS, merge, news, NOTHING, readSave, type PlayerErrorCode, type Save, type SyncAnswer } from '@scoop/player';
import { DurableObject } from 'cloudflare:workers';
import type { Env } from './worker.ts';

const DAY = 24 * 60 * 60_000;
/** Far more than a day of playing. Past it, nothing is stored until tomorrow. */
const CHANGES_A_DAY = 500;

/** `rev` goes up with every change. `revs` says in which one each part last changed. */
interface Meta { rev: number; revs: Record<string, number>; used: number; day: number; changes: number }

/**
 * One player: what their devices share. It is only ever asked, never keeps a socket or a timer, so it sleeps in between.
 * How two copies become one is in packages/player. The code is nowhere in here: the object is found by a hash of it.
 *
 * Kept in parts, because every part written is a row and those are counted: `rest`, `runs`, and the hands in 36 parts
 * by their first letter. One more hand writes about four rows, however long the list has become.
 */
export class PlayerObject extends DurableObject<Env> {
  private meta: Meta | undefined;
  private save: Save | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.meta = ctx.storage.kv.get<Meta>('meta');
  }

  /** false when the code is taken. */
  create(): boolean {
    if (this.meta) return false;
    const now = Date.now();
    this.save = NOTHING;
    this.keepMeta({ rev: 1, revs: {}, used: now, day: 0, changes: 0 });
    void this.ctx.storage.setAlarm(now + EMPTY_DAYS * DAY);
    return true;
  }

  /** Takes in what is new and answers with what changed since `since`. As text, so nobody has to read a long list of hands twice. */
  sync(since: number, sent: unknown): string | PlayerErrorCode {
    const meta = this.meta, now = Date.now();
    if (!meta) return 'no-player';
    const theirs = sent === null ? null : readSave(sent, now + AHEAD_MAX);
    if (sent !== null && !theirs) return 'bad-message';
    const was = (this.save ??= this.load()), before = meta.revs, gained = theirs && news(theirs, was);
    if (gained) {
      const failed = this.take(meta, was, gained, now);
      if (failed) return failed;
    }
    // Being looked at counts as used, but is not worth a row every time.
    if (now - this.meta!.used > 7 * DAY) this.keepMeta({ ...this.meta!, used: now });
    // A part they already had only changed by what they just sent, so they have it still.
    const save = since ? join(Object.entries(before).filter(([, rev]) => rev > since).map(([name]) => [name, partOf(this.save!, name)])) : this.save!;
    return JSON.stringify({ rev: this.meta!.rev, save, now } satisfies SyncAnswer);
  }

  /** false when there was nothing to delete. */
  erase(): boolean {
    if (!this.meta) return false;
    this.meta = undefined;
    this.save = null;
    void this.ctx.storage.deleteAlarm();
    void this.ctx.storage.deleteAll();
    return true;
  }

  /** After a week, and then once a year. Someone who came back in the meantime gets another. */
  override async alarm(): Promise<void> {
    if (!this.meta) return;
    const until = this.meta.used + (this.meta.rev > 1 ? KEPT_DAYS : EMPTY_DAYS) * DAY;
    if (until > Date.now()) return this.ctx.storage.setAlarm(until);
    this.erase();
  }

  private take(meta: Meta, was: Save, gained: Save, now: number): PlayerErrorCode | null {
    const next = merge(was, gained), day = Math.floor(now / DAY), changes = meta.day === day ? meta.changes + 1 : 1, rev = meta.rev + 1;
    if (!fits(next)) return 'full';
    if (changes > CHANGES_A_DAY) return 'too-many-tries';
    // A run that ended is among the hands, and takes an open one away.
    const maybe = ['rest', 'runs', ...new Set(Object.keys(gained.hands).map((key) => HANDS + key[0]))];
    const changed = maybe.filter((name) => name.startsWith(HANDS) || JSON.stringify(partOf(next, name)) !== JSON.stringify(partOf(was, name)));
    this.save = next;
    for (const name of changed) this.ctx.storage.kv.put(name, partOf(next, name));
    this.keepMeta({ rev, revs: { ...meta.revs, ...Object.fromEntries(changed.map((name) => [name, rev])) }, used: now, day, changes });
    return null;
  }
  private keepMeta(meta: Meta): void {
    this.meta = meta;
    this.ctx.storage.kv.put('meta', meta);
  }
  private load(): Save {
    return join([...this.ctx.storage.kv.list()].filter(([name]) => name !== 'meta'));
  }
}

const HANDS = 'hands ';
function partOf({ hands, runs, ...rest }: Save, name: string): unknown {
  if (name === 'rest') return rest;
  return name === 'runs' ? runs : Object.fromEntries(Object.entries(hands).filter(([key]) => name === HANDS + key[0]));
}
function join(parts: [string, unknown][]): Save {
  const save: Save = { ...NOTHING, hands: {} };
  for (const [name, part] of parts) {
    if (name === 'rest') Object.assign(save, part);
    else if (name === 'runs') save.runs = part as Save['runs'];
    else Object.assign(save.hands, part);
  }
  return save;
}
