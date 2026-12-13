import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // The contrast test reads the style files as text (?raw); other CSS stays unprocessed.
    css: { include: [/\.css\?raw$/] },
    setupFiles: ['./src/test/setup.ts'],
  },
});
