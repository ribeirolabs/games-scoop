import { useEffect, useState } from 'react';
import { text } from '../text/index.ts';
import { Button, clockText, Dialog, useSecondsLeft } from '../ui/index.ts';
import { PointsGuide } from './Points.tsx';
import { SettingsPanels } from './SettingsPage.tsx';

const t = text.menus.game;

/** The way to the menu from the showdown, the standings and while you are away. The arranging screen has a place of its own for it. */
export const MenuKey = ({ onOpen }: { onOpen(): void }) => <Button height={44} className="menu-key" data-menu onClick={onOpen}>{t.menu}</Button>;

interface GameMenuProps {
  heading: string;
  /** On this device's own Date.now(), null without a clock. The clock does not stop for a menu, so it shows on every page of it. */
  deadline: number | null;
  /** The last button, and what pressing it does to the game, when it does not ask. */
  leave: string;
  leaveSay?: string;
  onLeave(): void;
  onClose(): void;
}

/** Over a game in progress. Everything in it closes straight back to the game. */
export function GameMenu({ heading, deadline, leave, leaveSay, onLeave, onClose }: GameMenuProps) {
  const [page, setPage] = useState<'menu' | 'points' | 'settings'>('menu');
  // The key that opened it can be gone by now, with the screen it was on.
  useEffect(() => () => {
    if (!document.querySelector('dialog[open]') && (!document.activeElement || document.activeElement === document.body)) document.querySelector<HTMLElement>('[data-menu]')?.focus({ preventScroll: true });
  }, []);
  const clock = deadline !== null && <Clock deadline={deadline} />;
  if (page === 'points') return <Dialog key={page} label={text.menus.points.title} className="wide" onClose={onClose}>{clock}<PointsGuide close={<Button height={44} data-first onClick={onClose}>{text.menus.points.close}</Button>} /></Dialog>;
  if (page === 'settings') {
    return (
      <Dialog key={page} label={text.menus.settings.title} className="wide" onClose={onClose}>
        {clock}
        <div className="menu-head"><h2 className="title">{text.menus.settings.title}</h2><Button height={44} data-first onClick={onClose}>{text.menus.points.close}</Button></div>
        <div className="settings"><SettingsPanels /></div>
      </Dialog>
    );
  }
  return (
    <Dialog key={page} label={t.menu} className="menu" onClose={onClose}>
      {clock}
      <h2 className="quiet">{heading}</h2>
      <Button look="gold" data-first onClick={onClose}>{t.goOn}</Button>
      <Button onClick={() => setPage('points')}>{text.menus.points.title}</Button>
      <Button onClick={() => setPage('settings')}>{text.menus.settings.title}</Button>
      <Button onClick={onLeave} aria-describedby={leaveSay && 'menu-leave'}>{leave}</Button>
      {leaveSay && <p className="quiet centre" id="menu-leave">{leaveSay}</p>}
    </Dialog>
  );
}

export function Clock({ deadline }: { deadline: number }) {
  const left = useSecondsLeft(deadline);
  return <p className={`menu-clock${left <= 10 ? ' warn' : ''}`} role="timer"><span>{t.clockGoesOn}</span><b>{clockText(left)}</b></p>;
}
