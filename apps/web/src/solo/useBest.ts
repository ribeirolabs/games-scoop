import { useEffect, useState } from 'react';
import type { Card } from 'poker-hands';
import type { Best } from './best.ts';

/** Starts looking as soon as the hand is over, off the main thread, so the answer is usually there before anyone asks. */
export function useBest(dealt: readonly Card[], boards: number): Best | 'looking' | 'failed' {
  const key = dealt.join(' ');
  const [found, setFound] = useState<{ key: string; best: Best | 'failed' } | null>(null);
  useEffect(() => {
    const worker = new Worker(new URL('./best.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<Best>) => setFound({ key, best: e.data });
    worker.onerror = () => setFound({ key, best: 'failed' });
    worker.postMessage({ dealt: key.split(' '), boards });
    return () => worker.terminate();
  }, [key, boards]);
  return found?.key === key ? found.best : 'looking';
}
