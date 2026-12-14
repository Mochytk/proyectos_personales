export const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

// Only the result's arrival matters, so tests can pass a fake.
interface Registration {
  update(): Promise<unknown>;
}
type Page = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;

// The browser looks for a new service worker on navigations, and an installed app on the
// iPhone rarely navigates: it comes back from the background instead. So the app also asks
// when it returns to the foreground, and every hour while it stays open (ADR 0002).
export function watchForUpdates(registration: Registration, page: Page): () => void {
  const check = () => {
    if (page.visibilityState !== 'visible') return;
    // Without a network the check fails; the next one tries again.
    registration.update().catch(() => undefined);
  };
  page.addEventListener('visibilitychange', check);
  const timer = setInterval(check, UPDATE_CHECK_INTERVAL_MS);
  return () => {
    page.removeEventListener('visibilitychange', check);
    clearInterval(timer);
  };
}
