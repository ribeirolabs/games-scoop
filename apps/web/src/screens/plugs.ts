import { createContext, useContext } from 'react';
import type { Net } from '../contracts.ts';

/** PLUG IN: src/net/index.ts goes here. Until then the build has no server, and playing with friends is off. */
const noServer = () => Promise.reject(new Error('This build has no server'));
export const NetContext = createContext<Net>({
  online: false,
  createTable: noServer,
  peekTable: noServer,
  joinTable: () => { throw new Error('This build has no server'); },
});
export const useNet = (): Net => useContext(NetContext);

/** PLUG IN: solo records, kept on the device by src/solo. null is a record nobody has set yet. */
export interface SoloRecords { bestHand: number | null; bestRun: number | null; bestRound: number | null; lastRun: number | null }
export const RecordsContext = createContext<() => SoloRecords>(() => ({ bestHand: null, bestRun: null, bestRound: null, lastRun: null }));
export const useRecords = (): SoloRecords => useContext(RecordsContext)();
