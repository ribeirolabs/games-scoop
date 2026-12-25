import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { offline } from './src/solo/offline/plugin.ts';
import { version } from './src/version/plugin.ts';

// GitHub Pages serves from /games-scoop/, so asset paths are relative. Routes live in the hash for the same reason.
export default defineConfig({ base: './', plugins: [react(), version(), offline()] });
