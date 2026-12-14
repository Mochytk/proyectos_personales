import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UPDATE_CHECK_INTERVAL_MS, watchForUpdates } from './update-checks';

function fakePage(visibilityState: DocumentVisibilityState) {
  const target = new EventTarget();
  return Object.assign(target, { visibilityState });
}

describe('watchForUpdates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('checks for a new version when the app comes back to the foreground', () => {
    const registration = { update: vi.fn(() => Promise.resolve()) };
    const page = fakePage('hidden');
    watchForUpdates(registration, page);

    page.dispatchEvent(new Event('visibilitychange'));
    expect(registration.update).not.toHaveBeenCalled();

    page.visibilityState = 'visible';
    page.dispatchEvent(new Event('visibilitychange'));
    expect(registration.update).toHaveBeenCalledOnce();
  });

  it('checks every hour while the app stays open', () => {
    const registration = { update: vi.fn(() => Promise.resolve()) };
    watchForUpdates(registration, fakePage('visible'));

    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS - 1);
    expect(registration.update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(registration.update).toHaveBeenCalledOnce();
    expect(UPDATE_CHECK_INTERVAL_MS).toBe(60 * 60 * 1000);
  });

  it('does not check in the background', () => {
    const registration = { update: vi.fn(() => Promise.resolve()) };
    watchForUpdates(registration, fakePage('hidden'));
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS);
    expect(registration.update).not.toHaveBeenCalled();
  });

  it('ignores a failed check, as happens without a network', async () => {
    const registration = { update: vi.fn(() => Promise.reject(new Error('offline'))) };
    const page = fakePage('visible');
    watchForUpdates(registration, page);
    page.dispatchEvent(new Event('visibilitychange'));
    // An unhandled rejection would fail the run.
    await Promise.resolve();
    expect(registration.update).toHaveBeenCalledOnce();
  });

  it('stops checking once cleaned up', () => {
    const registration = { update: vi.fn(() => Promise.resolve()) };
    const page = fakePage('visible');
    const stop = watchForUpdates(registration, page);
    stop();
    page.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS);
    expect(registration.update).not.toHaveBeenCalled();
  });
});
