import { useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import type { Face } from '@scoop/protocol';
import { Back, Minus, Plus } from '../art/icons.tsx';
import { S, wake } from '../kit/sound.ts';
import { text } from '../text/index.ts';
import { useLanding } from './hooks.ts';
import { FaceImg } from './Pictures.tsx';
import { Repeat } from './repeat.ts';

type Look = 'gold' | 'violet' | 'dark' | 'low' | 'cream';
interface Shape { look?: Look; height?: 44 | 48 | 56 | 60 | 64; className?: string; children: ReactNode }
const classes = ({ look = 'dark', height = 56, className = '' }: Omit<Shape, 'children'>) => `key ${look} h${height} ${className}`;
/** The first tap also starts the audio, which browsers hold back until then. */
const tap = () => { wake(); S.over(); };
/** Not when it opens in a new tab. */
const instead = (e: MouseEvent, onStep?: () => void) => { if (onStep && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); onStep(); } };

export function Button({ look, height, className, onClick, ...rest }: Shape & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...rest} className={classes({ look, height, className })} onClick={(e) => { tap(); onClick?.(e); }} />;
}
/** `onStep` when it goes there in another way than by following the link. */
export function ButtonLink({ to, onStep, look, height, className, children }: Shape & { to: string; onStep?(): void }) {
  return <a href={to} className={classes({ look, height, className })} onClick={(e) => { tap(); instead(e, onStep); }}>{children}</a>;
}
/** `onStep` when it goes back in another way than by following the link. */
export function BackLink({ to = '#/', onStep, children = text.common.back }: { to?: string; onStep?(): void; children?: ReactNode }) {
  return <a href={to} className="back" onClick={(e) => { tap(); instead(e, onStep); }}><Back />{children}</a>;
}

/** One of a few, side by side. `mark` puts a small square on one, and is what a screen reader says about it. Real radio buttons underneath, so arrow keys work. */
export function Choice<T extends string | number | boolean>({ label, value, options, onPick, disabled }: {
  label: string; value: T; options: readonly { value: T; label: string; mark?: string | false }[]; onPick(value: T): void; disabled?(value: T): boolean;
}) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <label key={String(option.value)}>
            <input type="radio" name={name} aria-label={option.mark ? `${option.label}, ${option.mark}` : undefined} checked={option.value === value} disabled={disabled?.(option.value)} onChange={() => { tap(); onPick(option.value); }} />
            <span>{option.label}{option.mark && <i className="mark" />}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * A number between two buttons, in the same three columns as a Choice. Press and hold a button to go on.
 * One stop for the keyboard, like radio buttons: the arrows, Page up and down, Home and End work on the number.
 */
export function Stepper({ label, value, min, max, step, show, aloud, less, more, onPick }: {
  label: string; value: number; min: number; max: number; step: number; show(value: number): string; aloud(value: number): string; less: string; more: string; onPick(value: number): void;
}) {
  const now = useRef(value);
  now.current = value;
  /** A screen reader on a button does not hear the number change by itself. */
  const [said, setSaid] = useState('');
  /** false once there is nowhere further to go. */
  const go = (to: number): boolean => {
    const next = Math.min(max, Math.max(min, to));
    if (next === now.current) return false;
    now.current = next;
    tap();
    onPick(next);
    return next > min && next < max;
  };
  const latest = useRef(go);
  latest.current = go;
  const [repeat] = useState(() => new Repeat());
  useEffect(() => () => repeat.stop(), []);

  const button = (by: number, name: string, icon: ReactNode) => {
    const press = () => { const goesOn = latest.current(now.current + by); setSaid(aloud(now.current)); return goesOn; };
    return (
      // Not `disabled`, which would drop the keyboard when the last step is taken.
      <button type="button" tabIndex={-1} aria-label={name} aria-disabled={by < 0 ? value <= min : value >= max}
        onPointerDown={(e) => { if (e.button === 0) repeat.start(press); }} onPointerUp={repeat.stop} onPointerLeave={repeat.stop} onPointerCancel={repeat.stop}
        onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (repeat.isTap(e.detail)) press(); }}>{icon}</button>
    );
  };
  const keys: Record<string, () => number> = {
    ArrowUp: () => now.current + step, ArrowRight: () => now.current + step, ArrowDown: () => now.current - step, ArrowLeft: () => now.current - step,
    PageUp: () => now.current + 4 * step, PageDown: () => now.current - 4 * step, Home: () => min, End: () => max,
  };
  return (
    <fieldset className="choice stepper">
      <legend>{label}</legend>
      <div onKeyDown={(e) => { const to = keys[e.key]; if (to && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); go(to()); } }}>
        {button(-step, less, <Minus pixel={2} colour="currentColor" />)}
        <div role="spinbutton" tabIndex={0} aria-label={label} aria-valuenow={value} aria-valuemin={min} aria-valuemax={max} aria-valuetext={aloud(value)}>{show(value)}</div>
        {button(step, more, <Plus pixel={2} colour="currentColor" />)}
      </div>
      <span className="unseen" role="status">{said}</span>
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
  // In a layout effect, so it closes while still on the page and the keyboard goes back to where it was.
  useLayoutEffect(() => {
    const dialog = box.current!;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-first]')?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={box} className={`dialog ${className}`} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === box.current) onClose(); }}
      // A browser may close it without asking first: Android's back gesture, the second time in a row.
      onClose={() => { if (box.current && !box.current.open) onClose(); }}>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}

/** A screen that scrolls when it has to. Picks up the keyboard when the one before it took it away. */
export function Sheet({ className = '', children }: { className?: string; children: ReactNode }) {
  return <main ref={useLanding()} tabIndex={-1} className={`sheet ${className}`}>{children}</main>;
}

/** A sheet with a heading row. `title` sits in the middle on a computer and under Back on a phone. */
export function Page({ back, title, side, className = '', children }: { back?: ReactNode; title?: string; side?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <Sheet className={className}>
      {(back || title || side) && <header className="sheet-head">{back}{title && <h1 className="title" tabIndex={-1}>{title}</h1>}{side && <div className="side">{side}</div>}</header>}
      {children}
    </Sheet>
  );
}
