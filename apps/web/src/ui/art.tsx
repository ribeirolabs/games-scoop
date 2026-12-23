/**
 * PLUG IN: plain stand-ins for pictures the Art part is drawing (src/art/HomeScene.tsx, src/art/icons.tsx).
 * Everything else imports them from here, so only this file changes:
 *   export { HomeScene } from '../art/HomeScene.tsx';
 *   BackIcon: <Back />, PlusIcon: <Plus />, SignalIcon: lit ? <Signal pixel={small ? 2 : 3} /> : <SignalLost pixel={small ? 2 : 3} />
 * Then the `stand-in` rules in ui.css and screens.css can go.
 */
export function HomeScene({ className }: { className?: string }) {
  return <div className={`home-stand-in ${className ?? ''}`} aria-hidden />;
}
export const BackIcon = () => <span className="icon-stand-in" aria-hidden>&lt;</span>;
export const PlusIcon = () => <span className="icon-stand-in plus" aria-hidden>+</span>;
/** Bars with a cross, or lit bars once the signal is back. */
export const SignalIcon = ({ lit = false, small = false }: { lit?: boolean; small?: boolean }) => (
  <span className={`signal-stand-in${lit ? ' lit' : ''}${small ? ' small' : ''}`} aria-hidden><i /><i /><i /><i />{!lit && <b>x</b>}</span>
);
