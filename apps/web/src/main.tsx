import '@fontsource/jacquard-24';
import '@fontsource/jersey-10';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './base.css';
import { startSync } from './sync/sync.ts';
import { DevPage } from './dev/DevPage.tsx';

startSync();
const dev = import.meta.env.DEV && location.hash.startsWith('#/dev');
createRoot(document.getElementById('root')!).render(<StrictMode>{dev ? <DevPage /> : <App />}</StrictMode>);
