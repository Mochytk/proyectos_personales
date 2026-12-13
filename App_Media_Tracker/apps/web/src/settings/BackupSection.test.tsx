import { importBackup } from '@media-tracker/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import v5 from '../../../../packages/shared/test/fixtures/backups/v5.json?raw';
import v6 from '../../../../packages/shared/test/fixtures/backups/v6.json?raw';
import sync from '../../../../packages/shared/test/fixtures/sync/v1.json?raw';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';
import { seedItem } from '../test/seed';

const file = (text: string, name = 'respaldo.json') =>
  new File([text], name, { type: 'application/json' });

const pick = async (user: Awaited<ReturnType<typeof renderApp>>['user'], text: string) => {
  await user.upload(await screen.findByLabelText('Archivo de respaldo (.json)'), file(text));
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each(['estante', 'fotograma', 'portada'] as const)('Importar in %s', (style) => {
  it('previews a v5 backup, then imports it', async () => {
    const { db, user } = await renderApp('/ajustes', { style });
    const expected = (await importBackup(v5, Date.now())).data;
    await pick(user, v5);
    const row = within(await screen.findByRole('row', { name: /^Elementos/ }));
    expect(row.getAllByRole('cell')[0]?.textContent).toBe(String(expected.items.length));
    expect(await repos(db).items.all()).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Importar' }));
    expect((await screen.findByRole('status')).textContent).toMatch(/Importado: \d+ elementos/);
    expect(await repos(db).items.all()).toHaveLength(expected.items.length);
    expect(await repos(db).collections.all()).toHaveLength(expected.collections.length);
  });
});

describe('Importar', () => {
  it('writes nothing on Cancelar, and offers nothing new the second time', async () => {
    const { db, user } = await renderApp('/ajustes');
    await pick(user, v5);
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('button', { name: 'Importar' })).toBeNull();
    expect(await repos(db).items.all()).toHaveLength(0);

    await pick(user, v5);
    await user.click(await screen.findByRole('button', { name: 'Importar' }));
    await screen.findByText(/Importado:/);
    await pick(user, v5);
    expect(await screen.findByText(/No hay nada nuevo/)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Importar' }).disabled).toBe(true);
  });

  it('lists possible duplicates of what is already there', async () => {
    const { db, user } = await renderApp('/ajustes');
    await seedItem(db, 'Matrix', { externalKeys: ['tmdb:movie:603'] });
    await pick(user, v5);
    const heading = await screen.findByRole('heading', { name: /Posibles duplicados \(\d+\)/ });
    expect(heading.parentElement?.textContent).toMatch(
      /«Matrix» se parece a «Matrix» \(mismo identificador externo\)/,
    );
  });

  it('reads a sync file and a v6 backup, and lists the rows it leaves out', async () => {
    const { user } = await renderApp('/ajustes');
    await pick(user, sync);
    expect(
      await screen.findByRole('heading', { name: /importar el archivo de sincronización/ }),
    ).toBeTruthy();

    const broken = JSON.parse(v6) as { data: { items: unknown[] } };
    broken.data.items.push({ id: 'no-es-uuid', title: '<img src=x onerror=alert(1)>' });
    await pick(user, JSON.stringify(broken));
    const issues = await screen.findByRole('heading', { name: /Filas que se dejan fuera \(1\)/ });
    expect(issues.parentElement?.textContent).toMatch(/Elementos, fila \d+: /);
    // Text from the file is only ever text.
    expect(document.querySelector('img')).toBeNull();
  });

  it('shows the importer errors in Spanish', async () => {
    const { user } = await renderApp('/ajustes');
    await pick(user, 'esto no es json');
    expect((await screen.findByRole('alert')).textContent).toBe('El archivo no es un JSON válido.');
    await pick(user, JSON.stringify({ format: 'otra-cosa', data: {} }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/no es un respaldo/);
  });
});

describe('Exportar', () => {
  it('downloads al-dia-respaldo-AAAA-MM-DD.json, warns, and revokes the URL', async () => {
    const { db, user } = await renderApp('/ajustes');
    await seedItem(db, 'Matrix');
    const gone = await seedItem(db, 'Borrada');
    await repos(db).items.remove(gone.id);
    let blob: Blob | undefined;
    const create = vi.fn((b: Blob) => {
      blob = b;
      return 'blob:fake';
    });
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });

    expect(await screen.findByText(/quien lo abra puede leer todo/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Exportar respaldo' }));
    await waitFor(() => {
      expect(names).toHaveLength(1);
    });
    expect(names[0]).toMatch(/^al-dia-respaldo-\d{4}-\d{2}-\d{2}\.json$/);
    const parsed = JSON.parse((await blob?.text()) ?? '') as {
      schemaVersion: number;
      data: { items: { title: string }[] };
    };
    expect(parsed.schemaVersion).toBe(6);
    expect(parsed.data.items.map((i) => i.title)).toEqual(['Matrix']);
    await waitFor(
      () => {
        expect(revoke).toHaveBeenCalledWith('blob:fake');
      },
      { timeout: 3000 },
    );
  });
});
