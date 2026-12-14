import { createHabit, expect, habitToggle, test } from './helpers';

test('once loaded, the app opens, navigates and saves without a network', async ({
  page,
  context,
}) => {
  await page.goto('/');
  // The service worker precaches the whole build while it installs.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();

  // A deep link answers with the cached app shell; the habit lands in IndexedDB.
  await createHabit(page, { name: 'Leer sin conexión' });
  await page.goto('/');
  await habitToggle(page, 'Leer sin conexión').click();
  await expect(habitToggle(page, 'Leer sin conexión')).toHaveAttribute('aria-pressed', 'true');
});

test('the API is never answered from the cache', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const cachedUrls = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) urls.push(request.url);
    }
    return urls;
  });
  expect(cachedUrls.length).toBeGreaterThan(0);
  expect(cachedUrls.filter((url) => new URL(url).pathname.startsWith('/api/'))).toEqual([]);
});
