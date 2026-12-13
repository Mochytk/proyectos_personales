import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { headersFile, SECURITY_HEADERS } from './security-headers.ts';

export default defineConfig({
  plugins: [
    react(),
    // Service worker that precaches the build so the app opens without a network (ADR 0002).
    VitePWA({
      // public/manifest.webmanifest is the manifest; the plugin must not write its own.
      manifest: false,
      // A new version waits until every window of the app is closed, so an update never
      // reloads the page in the middle of a workout. A visible notice comes later (phase 4).
      registerType: 'prompt',
      // A <script defer src="/registerSW.js"> in the head: allowed by the CSP (script-src
      // falls back to 'self'), and it needs no extra package for the virtual module.
      injectRegister: 'script-defer',
      workbox: {
        // All three styles' fonts too, so changing style works offline (ADR 0009).
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,webmanifest}'],
        // Spanish only needs the latin subsets; the rest still load from the network.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,vietnamese}-*.woff2'],
        navigateFallback: 'index.html',
        // The API is always network-only: never answer it with the app shell.
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
      },
    }),
    {
      name: 'cloudflare-headers',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: '_headers',
          source: headersFile(SECURITY_HEADERS),
        });
      },
    },
  ],
  // In development the API runs apart, in `wrangler dev`; in production one Worker serves both.
  server: { proxy: { '/api': 'http://localhost:8787' } },
  preview: { headers: SECURITY_HEADERS },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
});
