/**
 * Keeps the display on while a game is open, so a long think does not lock the phone. The browser takes it back whenever the
 * page is out of sight. An iPhone may refuse it on the way back, and then allows it from a tap, so every tap tries again.
 * Installed on an iPhone it needs iOS 18.4. Where it is not there, or refused to save power, the display goes off as always.
 */
export function stayAwake(): () => void {
  const lock = typeof navigator === 'undefined' ? undefined : (navigator as { wakeLock?: WakeLock }).wakeLock;
  if (!lock) return () => {};
  let held: WakeLockSentinel | null = null, asking = false, over = false;
  const ask = async () => {
    if (over || asking || document.hidden || (held && !held.released)) return;
    asking = true;
    try {
      const got = await lock.request('screen');
      if (over) void got.release().catch(() => {}); else held = got;
    } catch { /* The next tap tries again. */ }
    asking = false;
  };
  const again = () => void ask();
  document.addEventListener('visibilitychange', again);
  // Both: which one counts as a tap differs per browser.
  for (const tap of ['pointerup', 'click', 'keydown']) addEventListener(tap, again, true);
  again();
  return () => {
    over = true;
    document.removeEventListener('visibilitychange', again);
    for (const tap of ['pointerup', 'click', 'keydown']) removeEventListener(tap, again, true);
    void held?.release().catch(() => {});
  };
}
