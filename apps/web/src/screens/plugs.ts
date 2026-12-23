import { createContext, useContext } from 'react';
import type { Net } from '../contracts.ts';
import { net } from '../net/index.ts';

/** The real one, unless a demo or a test wraps the app in another. */
export const NetContext = createContext<Net>(net);
export const useNet = (): Net => useContext(NetContext);

/** PLUG IN: solo records, kept on the device by src/solo. null is a record nobody has set yet. */
export interface SoloRecords { bestHand: number | null; bestRun: number | null; bestRound: number | null; lastRun: number | null }
export const RecordsContext = createContext<() => SoloRecords>(() => ({ bestHand: null, bestRun: null, bestRound: null, lastRun: null }));
export const useRecords = (): SoloRecords => useContext(RecordsContext)();
