import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { Face } from '@scoop/protocol';
import { Back } from '../art/icons.tsx';
import { S, wake } from '../kit/sound.ts';
import { text } from '../text/index.ts';
import { FaceImg } from './Pictures.tsx';

type Look = 'gold' | 'violet' | 'dark' | 'low' | 'cream';
interface Shape { look?: Look; height?: 44 | 48 | 56 | 60 | 64; className?: string; children: ReactNode }
const classes = ({ look = 'dark', height = 56, className = '' }: Omit<Shape, 'children'>) => `key ${look} h${height} ${className}`;
/** The first tap also starts the audio, which browsers hold back until then. */
const tap = () => { wake(); S.over(); };

export function Button({ look, height, className, onClick, ...rest }: Shape & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...rest} className={classes({ look, height, className })} onClick={(e) => { tap(); onClick?.(e); }} />;
}
export function ButtonLink({ to, look, height, className, children }: Shape & { to: string }) {
  return <a href={to} className={classes({ look, height, className })} onClick={tap}>{children}</a>;
}
export function BackLink({ to = '#/', children = text.common.back }: { to?: string; children?: ReactNode }) {
  return <a href={to} className="back" onClick={tap}><Back />{children}</a>;
}

/** One of a few, side by side. Real radio buttons underneath, so arrow keys work. */
export function Choice<T extends string | number | boolean>({ label, value, options, onPick, disabled }: {
  label: string; value: T; options: readonly { value: T; label: string }[]; onPick(value: T): void; disabled?(value: T): boolean;
}) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <label key={String(option.value)}>
            <input type="radio" name={name} checked={option.value === value} disabled={disabled?.(option.value)} onChange={() => { tap(); onPick(option.value); }} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Switch({ label, say, on, onFlip }: { label: string; say: string; on: boolean; onFlip(on: boolean): void }) {
  const id = useId();
  return (
    <div className="switch-row">
      <div><div className="big" id={id}>{label}</div><div className="quiet" id={`${id}s`}>{say}</div></div>
      <button type="button" role="switch" className="switch" aria-checked={on} aria-labelledby={id} aria-describedby={`${id}s`} onClick={() => { onFlip(!on); tap(); }}><span /></button>
    </div>
  );
}

/** Faces to pick from. Pictures of radio buttons, for the same reason as Choice. */
export function FacePicker({ faces, value, onPick }: { faces: readonly Face[]; value: Face; onPick(face: Face): void }) {
  const name = useId();
  return (
    <fieldset className="faces">
      <legend>{text.menus.who.face}</legend>
      <div>
        {faces.map((face) => (
          <label key={face}>
            <input type="radio" name={name} aria-label={text.menus.faces[face]} checked={face === value} onChange={() => { tap(); onPick(face); }} />
            <FaceImg face={face} size={3} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A panel over everything. The browser keeps the keyboard inside, and Escape closes it. */
export function Dialog({ label, className = '', onClose, children }: { label: string; className?: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={box} className={`dialog ${className}`} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === box.current) onClose(); }}>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}

/** A screen that scrolls when it has to. `title` sits in the middle on a computer and under Back on a phone. */
export function Page({ back, title, side, className = '', children }: { back?: ReactNode; title?: string; side?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <main className={`sheet ${className}`}>
      {(back || title || side) && <header className="sheet-head">{back}{title && <h1 className="title">{title}</h1>}{side && <div className="side">{side}</div>}</header>}
      {children}
    </main>
  );
}
