import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openTestDb } from '../test/db';
import { DatabaseProvider, useDb } from './DatabaseProvider';
import { StorageUnavailableError } from './db';
import { repos } from './repo';

function Probe() {
  useDb();
  return <p>Base abierta</p>;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('DatabaseProvider', () => {
  it('opens the database and creates the settings row', async () => {
    const db = await openTestDb();
    render(
      <DatabaseProvider open={() => Promise.resolve(db)}>
        <Probe />
      </DatabaseProvider>,
    );
    expect(await screen.findByText('Base abierta')).toBeTruthy();
    expect(await db.settings.count()).toBe(1);
    expect((await repos(db).settings.get()).style).toBe('rotate');
  });

  it('explains what to do when storage is unavailable, and retries', async () => {
    const db = await openTestDb();
    const open = vi
      .fn<() => Promise<typeof db>>()
      .mockRejectedValueOnce(new StorageUnavailableError())
      .mockResolvedValue(db);
    render(
      <DatabaseProvider open={open}>
        <Probe />
      </DatabaseProvider>,
    );
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('No pudimos abrir el almacenamiento');
    expect(alert.textContent).toContain('navegación privada');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Base abierta')).toBeTruthy();
  });

  it('shows a generic error for any other failure', async () => {
    render(
      <DatabaseProvider open={() => Promise.reject(new Error('boom'))}>
        <Probe />
      </DatabaseProvider>,
    );
    expect((await screen.findByRole('alert')).textContent).toContain('No pudimos cargar esto.');
  });

  it('gives up waiting after 10 seconds', () => {
    vi.useFakeTimers();
    render(
      <DatabaseProvider open={() => new Promise(() => undefined)}>
        <Probe />
      </DatabaseProvider>,
    );
    expect(screen.getByRole('status').textContent).toBe('Cargando…');
    act(() => {
      vi.advanceTimersByTime(9_999);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('alert').textContent).toContain('Está tardando más de lo normal.');
  });
});

it('reports a missing IndexedDB as unavailable', async () => {
  const { openDb } = await import('./db');
  const original = globalThis.indexedDB;
  // @ts-expect-error simulating a browser without IndexedDB
  delete globalThis.indexedDB;
  try {
    await expect(openDb('missing')).rejects.toBeInstanceOf(StorageUnavailableError);
  } finally {
    globalThis.indexedDB = original;
  }
  await waitFor(() => undefined);
});
