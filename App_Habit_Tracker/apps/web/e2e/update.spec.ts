import AxeBuilder from '@axe-core/playwright';
import { appendFile, cp, mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'vite';
import { expect, test as base } from './helpers';

interface App {
  url: string;
  // sw.js responses the server has finished sending.
  swFetches: () => number;
  deployNextVersion: () => Promise<void>;
}

// The browser fetches sw.js itself when it looks for an update, so Playwright cannot route
// it. Each test serves its own copy of the build instead, and deploys a "new version" by
// changing that copy's sw.js on disk.
const test = base.extend<{ app: App }>({
  // Playwright reads the fixtures a test uses from this pattern, even when it is empty.
  // eslint-disable-next-line no-empty-pattern
  app: async ({}, provide) => {
    const dir = await mkdtemp(join(tmpdir(), 'constancia-update-'));
    await cp(join(import.meta.dirname, '../dist'), dir, { recursive: true });
    let swFetches = 0;
    const server = await preview({
      root: join(import.meta.dirname, '..'),
      build: { outDir: dir },
      plugins: [
        {
          name: 'count-sw-fetches',
          // Before the static files, which answer sw.js without calling next().
          configurePreviewServer(previewServer) {
            previewServer.middlewares.use((request, response, next) => {
              if (request.url?.startsWith('/sw.js')) {
                response.on('finish', () => {
                  swFetches += 1;
                });
              }
              next();
            });
          },
        },
      ],
      preview: { port: 0, strictPort: false },
      logLevel: 'silent',
    });
    const { port } = server.httpServer.address() as AddressInfo;
    await provide({
      url: `http://localhost:${String(port)}/`,
      swFetches: () => swFetches,
      deployNextVersion: () => appendFile(join(dir, 'sw.js'), '\n// next version\n'),
    });
    await server.close();
    await rm(dir, { recursive: true, force: true });
  },
});

const banner = (page: import('@playwright/test').Page) =>
  page.getByRole('complementary', { name: 'Versión nueva' });

// Opens the app and lets the first version take control of the page. Chromium also looks
// for an update shortly after each navigation of a controlled page; the test waits for that
// check, so only returning to the foreground can find the next version.
async function openInstalled(page: import('@playwright/test').Page, app: App) {
  await page.goto(app.url);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const fetchesBeforeReload = app.swFetches();
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
  await expect.poll(() => app.swFetches()).toBeGreaterThan(fetchesBeforeReload);
}

// What the app does when it comes back from the background.
async function returnToForeground(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

test('the first version installs without a notice', async ({ page, app }) => {
  await openInstalled(page, app);
  await returnToForeground(page);
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

test('a new version is offered when the app comes back, and installs on request', async ({
  page,
  app,
}) => {
  await openInstalled(page, app);
  await app.deployNextVersion();
  await returnToForeground(page);

  await expect(banner(page).getByRole('status')).toHaveText('Hay una versión nueva de Constancia.');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id} (${String(v.nodes.length)})`)).toEqual([]);

  // The page reloads under the new version, and the notice is gone.
  await Promise.all([
    page.waitForEvent('load'),
    banner(page).getByRole('button', { name: 'Actualizar' }).click(),
  ]);
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
  const waiting = await page.evaluate(
    async () => (await navigator.serviceWorker.getRegistration())?.waiting ?? null,
  );
  expect(waiting).toBeNull();
});

test('"Después" hides the notice and keeps the new version waiting', async ({ page, app }) => {
  await openInstalled(page, app);
  await app.deployNextVersion();
  await returnToForeground(page);

  await banner(page).getByRole('button', { name: 'Después' }).click();
  await expect(banner(page)).toHaveCount(0);
  const waiting = await page.evaluate(
    async () => (await navigator.serviceWorker.getRegistration())?.waiting !== null,
  );
  expect(waiting).toBe(true);
});
