import type { Card } from 'poker-hands';
import { findBest } from './best.ts';

onmessage = (e: MessageEvent<Card[]>) => postMessage(findBest(e.data));
