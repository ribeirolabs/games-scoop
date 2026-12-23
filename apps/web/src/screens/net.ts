import { createContext, useContext } from 'react';
import type { Net } from '../contracts.ts';
import { net } from '../net/index.ts';

/** The real one, unless a demo or a test wraps the app in another. */
export const NetContext = createContext<Net>(net);
export const useNet = (): Net => useContext(NetContext);
