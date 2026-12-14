import { describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from './service-worker';

function fakeWorker(state: ServiceWorkerState) {
  return Object.assign(new EventTarget(), { state, postMessage: vi.fn() });
}
type FakeWorker = ReturnType<typeof fakeWorker>;

function fakeRegistration(waiting: FakeWorker | null = null) {
  return Object.assign(new EventTarget(), {
    waiting,
    installing: null as FakeWorker | null,
    update: vi.fn(() => Promise.resolve()),
  });
}

function fakeContainer(hasController: boolean, registration = fakeRegistration()) {
  return Object.assign(new EventTarget(), {
    controller: hasController ? fakeWorker('activated') : null,
    register: vi.fn(() => Promise.resolve(registration)),
  });
}

// A new worker starts installing and finishes.
function install(registration: ReturnType<typeof fakeRegistration>): FakeWorker {
  const worker = fakeWorker('installing');
  registration.installing = worker;
  registration.dispatchEvent(new Event('updatefound'));
  worker.state = 'installed';
  worker.dispatchEvent(new Event('statechange'));
  return worker;
}

describe('registerServiceWorker', () => {
  it('registers the service worker of the build for the whole app', async () => {
    const container = fakeContainer(false);
    await registerServiceWorker(container, vi.fn(), vi.fn());
    expect(container.register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
  });

  it('offers nothing on the first install, when no version is running yet', async () => {
    const registration = fakeRegistration();
    const onUpdateReady = vi.fn();
    await registerServiceWorker(fakeContainer(false, registration), onUpdateReady, vi.fn());
    install(registration);
    expect(onUpdateReady).not.toHaveBeenCalled();
  });

  it('offers a new version once it is installed', async () => {
    const registration = fakeRegistration();
    const onUpdateReady = vi.fn<(activate: () => void) => void>();
    await registerServiceWorker(fakeContainer(true, registration), onUpdateReady, vi.fn());
    expect(onUpdateReady).not.toHaveBeenCalled();

    const worker = install(registration);
    expect(onUpdateReady).toHaveBeenCalledOnce();
    onUpdateReady.mock.calls[0]?.[0]();
    expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  });

  it('offers a version that was already waiting when the app opened', async () => {
    const waiting = fakeWorker('installed');
    const onUpdateReady = vi.fn<(activate: () => void) => void>();
    await registerServiceWorker(
      fakeContainer(true, fakeRegistration(waiting)),
      onUpdateReady,
      vi.fn(),
    );
    expect(onUpdateReady).toHaveBeenCalledOnce();
    onUpdateReady.mock.calls[0]?.[0]();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  });

  it('reloads once when the new version takes over', async () => {
    const container = fakeContainer(true);
    const reload = vi.fn();
    await registerServiceWorker(container, vi.fn(), reload);
    container.dispatchEvent(new Event('controllerchange'));
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('does not reload when the first version takes over', async () => {
    const container = fakeContainer(false);
    const reload = vi.fn();
    await registerServiceWorker(container, vi.fn(), reload);
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).not.toHaveBeenCalled();
  });
});
