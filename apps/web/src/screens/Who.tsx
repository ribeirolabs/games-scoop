import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { NAME_MAX } from '@scoop/protocol';
import { text } from '../text/index.ts';
import { BackLink, Button, Dialog, FacePicker, Page } from '../ui/index.ts';
import { cleanName, FACE_ORDER, savePlayer, usePlayer, type Player } from './player.ts';

/** Name and face fields. The parent holds the draft and decides when to keep it. */
export function WhoFields({ draft, onChange, missing }: { draft: Player; onChange(next: Player): void; missing?: boolean }) {
  const t = text.menus.who, id = useId();
  return (
    <>
      <div className="field">
        <label htmlFor={id}>{t.name}</label>
        <input id={id} className="input" value={draft.name} placeholder={t.placeholder} maxLength={NAME_MAX} autoComplete="nickname" autoCapitalize="words" enterKeyHint="done" spellCheck={false}
          aria-invalid={missing || undefined} aria-describedby={missing ? `${id}e` : undefined} onChange={(e) => onChange({ ...draft, name: e.target.value })} />
        {missing && <p className="warn" id={`${id}e`} role="alert">{text.menus.join.noName}</p>}
      </div>
      <FacePicker faces={FACE_ORDER} value={draft.face} onPick={(face) => onChange({ ...draft, face })} />
    </>
  );
}

/** Keeps a draft until it has a name. `submit` returns the saved player, or null and shows what is missing. */
export function useWho() {
  const [draft, setDraft] = useState(usePlayer());
  const [tried, setTried] = useState(false);
  const missing = tried && !cleanName(draft.name);
  return {
    fields: <WhoFields draft={draft} onChange={setDraft} missing={missing} />,
    submit(): Player | null {
      setTried(true);
      const next = { name: cleanName(draft.name), face: draft.face };
      if (!next.name) return null;
      savePlayer(next);
      return next;
    },
  };
}

/** Asked once, before opening the first table. */
export function WhoPage({ onDone, note }: { onDone(): void; note?: ReactNode }) {
  const who = useWho(), t = text.menus.who;
  const submit = (e: FormEvent) => { e.preventDefault(); if (who.submit()) onDone(); };
  return (
    <Page back={<BackLink />} className="narrow">
      <form className="column who" onSubmit={submit} noValidate>
        <div><h1 className="title">{t.title}</h1><p className="quiet">{note ?? t.say}</p></div>
        {who.fields}
        <div className="foot"><Button type="submit" look="gold">{t.next}</Button></div>
      </form>
    </Page>
  );
}

/** "Change" in Settings. */
export function WhoDialog({ onClose }: { onClose(): void }) {
  const who = useWho(), t = text.menus.who;
  const submit = (e: FormEvent) => { e.preventDefault(); if (who.submit()) onClose(); };
  return (
    <Dialog label={text.menus.settings.nameAndFace} onClose={onClose}>
      <form className="column who" onSubmit={submit} noValidate>
        <h2 className="title">{text.menus.settings.nameAndFace}</h2>
        {who.fields}
        <div className="buttons"><Button onClick={onClose}>{t.cancel}</Button><Button type="submit" look="gold">{t.save}</Button></div>
      </form>
    </Dialog>
  );
}
