import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import type { Special } from '@scoop/rules';
import { StageView, wake } from '../kit/index.ts';
import { text } from '../text/index.ts';
import { WinScene, type Win, type WinView } from './WinScene.ts';
import './sleeve.css';

const t = text.sleeve;

export interface WinProps {
  win: Win;
  /** The points already stand past the mark: no meter to wait for. */
  begun: boolean;
  /** Told the moment one is tapped, before it turns over. */
  onPick(at: number): void;
  /** One has to go, so the held ones are on this screen now. */
  onThird(): void;
  /** The game goes on. `away` when one had to go: the held ones first, and then the new one. */
  onKeep(away: number | null): void;
  /** For the table: where the points passed the mark, in CSS pixels. */
  ref?: Ref<{ burst(x: number, y: number): void }>;
}

/** Over the table, between two hands: a mark was passed. The canvas draws it, and the buttons over it take the taps. */
export function WinScreen({ win, begun, onPick, onKeep, onThird, ref }: WinProps) {
  const [view, setView] = useState<WinView>({ phase: 'meter', boxes: [], away: null }), on = useRef({ onPick, onKeep });
  on.current = { onPick, onKeep };
  // One scene from the mark to the end of it, whatever is kept on the way.
  const scene = useMemo(() => new WinScene(win, { pick: (at) => on.current.onPick(at), keep: (away) => on.current.onKeep(away), tell: setView }, begun), []);
  useImperativeHandle(ref, () => ({ burst: (x, y) => scene.burst(x, y) }), [scene]);
  const { phase, boxes, away } = view, root = useRef<HTMLDivElement>(null);
  useEffect(() => { if (phase === 'third') onThird(); }, [phase]);
  // Each step has something to press, and what was pressed is gone.
  useEffect(() => { root.current?.focus({ preventScroll: true }); }, [phase]);

  const say = (card: Special | null) => { const { name, does } = card ? t.cards[card] : t.blank; return t.aloud.won(name, does); };
  const card = win.picked === null ? undefined : win.offered[win.picked], others = win.offered.filter((_, i) => i !== win.picked).map((c) => (c ? t.cards[c].name : t.blank.name)).join(', ');
  const names = card ? [...win.held, card] : [];
  return (
    <div ref={root} className="sleeve-win" tabIndex={-1} onPointerDown={wake} role="dialog" aria-label={phase === 'third' ? t.keepTwo : t.past(win.mark)}>
      <div aria-hidden="true"><StageView scene={scene} label="" /></div>
      {(phase === 'meter' || phase === 'open') && <button type="button" className="sleeve-any" aria-label={t.goOn} onClick={() => scene.goOn()} />}
      {phase === 'pick' && boxes.map((box, i) => <button key={i} type="button" style={box} aria-label={t.aloud.picked(i + 1, boxes.length)} onClick={() => scene.pick(i)} />)}
      {phase === 'third' && names.map((name, i) => <button key={i} type="button" style={boxes[i]} aria-label={say(name)} aria-pressed={i === away} onClick={() => scene.choose(i)} />)}
      {phase === 'third' && away !== null && <button type="button" className="sleeve-throw" onClick={() => void scene.throwAway()}>{t.throwAway}</button>}
      <p className="sr" role="status">{phase === 'pick' ? `${t.past(win.mark)}. ${t.pick}` : phase === 'open' && card !== undefined ? `${say(card)} ${t.aloud.other(others)}` : phase === 'third' ? `${t.keepTwo}. ${t.canHold}` : ''}</p>
    </div>
  );
}
