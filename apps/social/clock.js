/**
 * Runs in the page before the game does. Time stands still here until `filming.step` moves it by one picture, for
 * everything: frames, timers, dates, CSS. Sound is written down on that same clock and turned into a file at the end.
 */
(() => {
  const START = Date.parse('2026-01-01T20:00:00Z'), RATE = 48000;
  let now = 0, ids = 1, from = 0, seed = 7;
  const frames = new Map(), timers = new Map(), css = new WeakMap();
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  performance.now = () => now;
  Date.now = () => Math.round(START + now);
  window.requestAnimationFrame = (f) => { frames.set(++ids, f); return ids; };
  window.cancelAnimationFrame = (id) => { frames.delete(id); };
  const timer = (again) => (f, ms = 0, ...rest) => { timers.set(++ids, { at: now + Math.max(1, ms), f, rest, every: again ? Math.max(1, ms) : 0 }); return ids; };
  window.setTimeout = timer(false);
  window.setInterval = timer(true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };

  let sound = null;
  window.AudioContext = function AudioContext() {
    if (sound) return sound;
    sound = new OfflineAudioContext(1, RATE * 150, RATE);
    const as = (name, get) => Object.defineProperty(sound, name, { configurable: true, get });
    as('currentTime', () => Math.max(0, now - from) / 1000);
    as('state', () => 'running');
    sound.resume = sound.suspend = sound.close = async () => {};
    return sound;
  };

  const mark = document.createElement('div');
  mark.style.cssText = 'position:fixed;left:0;top:0;width:32px;height:32px;margin:-16px;z-index:2147483647;pointer-events:none;opacity:0;clip-path:polygon(25% 0,75% 0,75% 12.5%,87.5% 12.5%,87.5% 25%,100% 25%,100% 75%,87.5% 75%,87.5% 87.5%,75% 87.5%,75% 100%,25% 100%,25% 87.5%,12.5% 87.5%,12.5% 75%,0 75%,0 25%,12.5% 25%,12.5% 12.5%,25% 12.5%)';
  window.filming = {
    /** The film begins here: second 0 of the sound. */
    begin() { from = now; },
    async step(ms, { x, y, down, seen }) {
      now += ms;
      for (;;) {
        const due = [...timers].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        const [id, t] = due;
        if (t.every) t.at += t.every; else timers.delete(id);
        t.f(...t.rest);
      }
      const run = [...frames.values()];
      frames.clear();
      for (const f of run) f(now);
      // React draws in its own time. Let it finish.
      for (let i = 0; i < 3; i++) await new Promise((ok) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = ok; port2.postMessage(0); });
      for (const a of document.getAnimations()) {
        if (!css.has(a)) { css.set(a, now); a.pause(); }
        const t = now - css.get(a), end = a.effect.getComputedTiming().endTime;
        if (t >= end) a.finish(); else a.currentTime = t;
      }
      if (!mark.isConnected) document.documentElement.append(mark);
      mark.style.opacity = seen * (down ? 0.75 : 0.4);
      mark.style.background = down ? '#ffd070' : '#f6ead0';
      mark.style.transform = `translate(${x}px, ${y}px) scale(${down ? 0.8 : 1})`;
    },
    /** All that was heard, as 16-bit samples. */
    async heard() {
      const seconds = (now - from) / 1000, out = new Int16Array(Math.round(seconds * RATE));
      if (sound) {
        const got = (await sound.startRendering()).getChannelData(0);
        for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, got[i])) * 32767;
      }
      let text = '';
      const bytes = new Uint8Array(out.buffer);
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    },
  };
})();
