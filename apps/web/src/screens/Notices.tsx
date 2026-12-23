import { type ReactNode } from 'react';
import type { ErrorCode } from '@scoop/protocol';
import { text } from '../text/index.ts';
import { Button, ButtonLink, Sheet } from '../ui/index.ts';

export type Problem = ErrorCode | 'no-signal';
/** What went wrong with a call to the server. Net errors carry a `code`; anything else is no answer at all. */
export function problemOf(error: unknown): Problem {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code in text.signal.errors ? (code as Problem) : 'no-signal';
}

/** A problem, said in place. */
export const Notice = ({ title, say }: { title: string; say?: string }) => <p className="notice" role="alert"><span className="warn">{title}</span>{say && <> {say}</>}</p>;

/** A whole screen with one thing to say and a way out. */
export function MessagePage({ title, say, children }: { title: string; say: string; children: ReactNode }) {
  return (
    <Sheet className="message">
      <div className="column">
        <h1 className="title">{title}</h1>
        <p className="quiet">{say}</p>
        <div className="buttons">{children}</div>
      </div>
    </Sheet>
  );
}

/** Playing with friends in a build that has no server. */
export function SoloOnly({ code }: { code?: string }) {
  const t = text.signal;
  return (
    <MessagePage title={t.soloOnly.title} say={code ? t.soloOnly.say(code) : t.soloOnly.sayPlain}>
      <ButtonLink to="#/">{t.home}</ButtonLink>
      <ButtonLink to="#/alone" look="gold">{t.alone}</ButtonLink>
    </MessagePage>
  );
}

/** Anything that keeps you from the table. */
export function ErrorPage({ why, onAgain }: { why: Problem | 'elsewhere'; onAgain(): void }) {
  const t = text.signal;
  const { title, say } = why === 'elsewhere' ? t.elsewhere : t.errors[why];
  const next =
    why === 'no-table' ? <ButtonLink to="#/join" look="gold">{t.otherCode}</ButtonLink>
    : why === 'full' ? <ButtonLink to="#/new" look="gold">{t.newTable}</ButtonLink>
    : why === 'old-version' ? <Button look="gold" onClick={() => location.reload()}>{t.reload}</Button>
    : <Button look="gold" onClick={onAgain}>{why === 'elsewhere' ? t.here : t.again}</Button>;
  return <MessagePage title={title} say={say}><ButtonLink to="#/">{t.home}</ButtonLink>{next}</MessagePage>;
}
