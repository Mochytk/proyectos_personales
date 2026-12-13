import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MediaDb } from '../db/db';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';
import { seedItem } from '../test/seed';

const ROOT = '11111111-1111-4111-8111-111111111111';
const PART = '22222222-2222-4222-8222-222222222222';

const saga = (db: MediaDb, id: string, name: string, over = {}) =>
  repos(db).collections.create({ id, name, kind: 'book', externalKeys: [], ...over });
const link = (
  db: MediaDb,
  parent: string,
  kind: 'item' | 'collection',
  child: string,
  pos: number,
) => repos(db).collectionEntries.link(parent, kind, child, pos);

// A root with a sub-saga (books A and B) and book C, which is also in the sub-saga.
async function seedTree(db: MediaDb) {
  await saga(db, ROOT, 'Gran saga', { plannedCount: 7 });
  await saga(db, PART, 'Primera parte');
  const a = await seedItem(db, 'Libro A', { type: 'book' });
  const b = await seedItem(db, 'Libro B', { type: 'book' });
  const c = await seedItem(db, 'Libro C', { type: 'book' });
  await link(db, ROOT, 'collection', PART, 1);
  await link(db, ROOT, 'item', c.id, 2);
  await link(db, PART, 'item', a.id, 1);
  await link(db, PART, 'item', b.id, 2);
  await link(db, PART, 'item', c.id, 3);
  return { a, b, c };
}

const order = () =>
  within(screen.getByRole('region', { name: 'Orden de lectura' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent);

describe.each(['estante', 'fotograma', 'portada'] as const)('Detalle de saga in %s', (style) => {
  it('shows the expanded tree and the reading order with "N de M"', async () => {
    const { db } = await renderApp(`/sagas/${ROOT}`, { style });
    const { a } = await seedTree(db);
    await screen.findByRole('heading', { level: 1, name: 'Gran saga' });
    const tree = within(await screen.findByRole('region', { name: 'Estructura' }));
    expect(await tree.findByText('Primera parte')).toBeTruthy();
    expect(order()).toEqual(['1 de 7Libro A', '2 de 7Libro B', '3 de 7Libro C']);
    const links = within(screen.getByRole('region', { name: 'Orden de lectura' })).getAllByRole(
      'link',
    );
    expect(links[0]?.getAttribute('href')).toBe(`/biblioteca/${a.id}`);
  });
});

describe('Detalle de saga', () => {
  it('shows not found for an unknown saga', async () => {
    await renderApp(`/sagas/${ROOT}`);
    expect(await screen.findByText('No encontramos esta página')).toBeTruthy();
  });

  it('renames and edits the planned count, and rejects a bad count', async () => {
    const { db, user } = await renderApp(`/sagas/${ROOT}`);
    await saga(db, ROOT, 'Gran saga', { plannedCount: 7 });
    const name = await screen.findByLabelText('Nombre');
    await user.clear(name);
    await user.type(name, 'Saga grande');
    const count = screen.getByLabelText(/Total de obras/);
    await user.clear(count);
    await user.type(count, '0');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/mayor que 0/);
    await user.clear(count);
    await user.type(count, '9');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(async () => {
      const row = await repos(db).collections.get(ROOT);
      expect(row?.name).toBe('Saga grande');
      expect(row?.plannedCount).toBe(9);
    });
    await user.clear(count);
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(async () => {
      expect((await repos(db).collections.get(ROOT))?.plannedCount).toBeUndefined();
    });
  });

  it('moves an item up with the buttons and updates the reading order', async () => {
    const { db, user } = await renderApp(`/sagas/${PART}`);
    await seedTree(db);
    await screen.findByRole('region', { name: 'Orden de lectura' });
    await user.click(await screen.findByRole('button', { name: /Subir «Libro B»/ }));
    await waitFor(() => {
      expect(order()).toEqual(['1 de 3Libro B', '2 de 3Libro A', '3 de 3Libro C']);
    });
    expect(screen.getByRole('status').textContent).toMatch(/Libro B quedó en el lugar 1 de 3/);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: /Subir «Libro B»/ }).disabled,
    ).toBe(true);
  });

  it('adds and removes an item', async () => {
    const { db, user } = await renderApp(`/sagas/${PART}`);
    await saga(db, PART, 'Primera parte');
    const extra = await seedItem(db, 'Libro suelto', { type: 'book' });
    await user.selectOptions(await screen.findByLabelText('Elemento'), extra.id);
    await user.click(screen.getByRole('button', { name: 'Añadir elemento' }));
    await waitFor(() => {
      expect(order()).toEqual(['1 de 1Libro suelto']);
    });
    await user.click(screen.getByRole('button', { name: /Quitar «Libro suelto»/ }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Orden de lectura' })?.textContent).toMatch(
        /Cuando añadas/,
      );
    });
  });

  it('creates a sub-saga and rejects a cycle', async () => {
    const { db, user } = await renderApp(`/sagas/${PART}`);
    await seedTree(db);
    await user.type(await screen.findByLabelText('Subsaga nueva'), 'Apéndice');
    await user.click(screen.getByRole('button', { name: 'Crear subsaga' }));
    expect(await screen.findByText('Apéndice')).toBeTruthy();
    // PART already sits inside ROOT, so putting ROOT inside PART would close a loop.
    await user.selectOptions(screen.getByLabelText('Subsaga existente'), ROOT);
    await user.click(screen.getByRole('button', { name: 'Añadir subsaga' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/dentro de sí misma/);
    expect(await repos(db).collectionEntries.forCollection(PART)).toHaveLength(4);
  });

  it('rejects going deeper than 4 levels', async () => {
    const L3 = '33333333-3333-4333-8333-333333333333';
    const L4 = '44444444-4444-4444-8444-444444444444';
    const L5 = '55555555-5555-4555-8555-555555555555';
    const { db, user } = await renderApp(`/sagas/${L4}`);
    for (const [id, n] of [
      [ROOT, 1],
      [PART, 2],
      [L3, 3],
      [L4, 4],
      [L5, 5],
    ] as const) {
      await saga(db, id, `Nivel ${String(n)}`);
    }
    await link(db, ROOT, 'collection', PART, 1);
    await link(db, PART, 'collection', L3, 1);
    await link(db, L3, 'collection', L4, 1);
    await user.selectOptions(await screen.findByLabelText('Subsaga existente'), L5);
    await user.click(screen.getByRole('button', { name: 'Añadir subsaga' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/hasta 4 niveles/);
    expect(await repos(db).collectionEntries.forCollection(L4)).toHaveLength(0);
  });
});
