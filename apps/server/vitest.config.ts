import { defineConfig } from 'vitest/config';

// Each file starts its own local server.
export default defineConfig({ test: { testTimeout: 30_000, hookTimeout: 60_000 } });
