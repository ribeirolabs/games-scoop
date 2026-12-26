import { loop } from './tune.ts';

onmessage = (e: MessageEvent<number>) => { const made = loop(e.data); postMessage(made, { transfer: [made.buffer] }); };
