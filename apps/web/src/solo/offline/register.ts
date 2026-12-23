/**
 * Loaded by index.html, on its own. Installs the service worker, looks for new versions when the player comes back, and
 * moves to one only on the home screen, never in the middle of a hand or a match.
 */
const HOUR = 3_600_000;

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  // The first install also takes over the page, but that page is already the newest.
  let firstTime = !sw.controller, stale = false, looked = Date.now();
  const atHome = () => /^#?\/?$/.test(location.hash);
  const moveOn = () => { if (stale && atHome()) location.reload(); };

  /** With a network the page itself is already the newest, so there is nothing to move to. */
  const isOld = async () => {
    const mine = document.querySelector<HTMLScriptElement>('script[type=module][src]')?.getAttribute('src');
    const newest = await fetch('./', { cache: 'no-cache' }).then((r) => r.text(), () => '');
    return !mine || !newest.includes(mine);
  };

  sw.addEventListener('controllerchange', () => {
    if (firstTime) { firstTime = false; return; }
    void isOld().then((old) => {
      stale = old;
      // Straight away only if nobody is looking. Otherwise the next time they come home or come back.
      if (document.hidden) moveOn();
    });
  });
  addEventListener('hashchange', moveOn);
  addEventListener('load', () => {
    // Relative to the page, so it works from a subfolder too.
    void sw.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        moveOn();
        if (Date.now() - looked < HOUR) return;
        looked = Date.now();
        reg.update().catch(() => { /* no network */ });
      });
    }, () => { /* The game works without it, only not offline. */ });
  });
}
export {};
