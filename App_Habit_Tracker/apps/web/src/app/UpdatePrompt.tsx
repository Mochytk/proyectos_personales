import { useEffect, useState } from 'react';
import { registerServiceWorker } from './service-worker';
import { UpdateBanner } from './UpdateBanner';
import { watchForUpdates } from './update-checks';

// Registers the service worker once per page (StrictMode runs effects twice in development)
// and offers each new version once it is installed and waiting.
let started = false;

export function UpdatePrompt() {
  const [activate, setActivate] = useState<(() => void) | null>(null);

  useEffect(() => {
    if (started || !('serviceWorker' in navigator)) return;
    started = true;
    registerServiceWorker(
      navigator.serviceWorker,
      (next) => {
        setActivate(() => next);
      },
      () => {
        window.location.reload();
      },
    )
      .then((registration) => watchForUpdates(registration, document))
      .catch((error: unknown) => {
        // Without a service worker the app still works online; it just does not cache.
        console.error('Service worker registration failed', error);
      });
  }, []);

  if (!activate) return null;
  return (
    <UpdateBanner
      onUpdate={activate}
      onDismiss={() => {
        setActivate(null);
      }}
    />
  );
}
