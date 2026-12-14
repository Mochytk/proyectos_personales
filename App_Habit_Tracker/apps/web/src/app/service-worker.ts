// Just the parts of the Service Worker API this file uses, so tests can pass fakes.
interface WorkerLike extends EventTarget {
  readonly state: ServiceWorkerState;
  postMessage(message: unknown): void;
}
interface RegistrationLike extends EventTarget {
  readonly waiting: WorkerLike | null;
  readonly installing: WorkerLike | null;
}
interface ContainerLike<R extends RegistrationLike> extends EventTarget {
  readonly controller: unknown;
  register(url: string, options: RegistrationOptions): Promise<R>;
}

// Registers the service worker that vite-plugin-pwa generates (dist/sw.js) without its
// virtual module, which would need workbox-window as a direct dependency (ADR 0002).
// A new version waits, as `registerType: 'prompt'` builds it; onUpdateReady receives the
// function that activates it, and the page reloads once the new version takes over.
export async function registerServiceWorker<R extends RegistrationLike>(
  container: ContainerLike<R>,
  onUpdateReady: (activate: () => void) => void,
  reload: () => void,
): Promise<R> {
  // Without a running version this is the first install: nothing to offer or reload.
  const isUpdate = container.controller !== null;
  let reloading = false;
  container.addEventListener('controllerchange', () => {
    if (!isUpdate || reloading) return;
    reloading = true;
    reload();
  });

  const registration = await container.register('/sw.js', { scope: '/' });
  const offer = (worker: WorkerLike) => {
    if (!isUpdate) return;
    onUpdateReady(() => {
      // dist/sw.js listens for this message and calls skipWaiting().
      worker.postMessage({ type: 'SKIP_WAITING' });
    });
  };

  if (registration.waiting) offer(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') offer(worker);
    });
  });
  return registration;
}
