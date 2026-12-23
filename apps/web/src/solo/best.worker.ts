import type { Card } from 'poker-hands';
import { findBest } from './best.ts';

onmessage = (e: MessageEvent<{ dealt: Card[]; boards: number }>) => postMessage(findBest(e.data.dealt, e.data.boards));
