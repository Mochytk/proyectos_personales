import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';
import { addItem, addSaga } from '../test/seed';

const show: Parameters<typeof addItem>[1] = {
  title: 'Serie de prueba',
  type: 'tv_show',
  status: 'in_progress',
  checkpointType: 'episodes',
  totalCheckpoints: 5,
  seasons: [3, 2],
  currentCheckpoint: 1,
  progress: 0.2,
};

// Renders the app, seeds with `seed`, and opens the item through the library like a person would.
async function openDetail(
  seed: (db: Awaited<ReturnType<typeof renderApp>>['db']) => Promise<{ id: string; title: string }>,
  style?: 'estante' | 'fotograma' | 'portada',
) {
  const app = await renderApp('/biblioteca', style && { style });
  const item = await seed(app.db);
  await app.user.click(await screen.findByRole('link', { name: item.title }));
  await screen.findByRole('heading', { level: 1, name: item.title });
  return { ...app, item };
}
const saved = async (db: Awaited<ReturnType<typeof renderApp>>['db'], id: string) => {
  const item = await repos(db).items.get(id);
  if (!item) throw new Error('item missing');
  return item;
};

describe.each(['estante', 'fotograma', 'portada'] as const)('Item detail in %s', (style) => {
  it('shows seasons, finishes one, and counts a double tap twice', async () => {
    const { db, user, item } = await openDetail((d) => addItem(d, show), style);
    const progress = screen.getByRole('region', { name: 'Progreso' });
    expect(within(progress).getByText('Temporada 1: 1 de 3')).toBeTruthy();
    expect(within(progress).getByText('Siguiente: T1 · E2')).toBeTruthy();

    // Two taps in the same tick: both must count, none lost, none repeated.
    const plusOne = within(progress).getByRole('button', { name: '+1 en Serie de prueba' });
    fireEvent.click(plusOne);
    fireEvent.click(plusOne);
    await waitFor(async () => {
      expect((await saved(db, item.id)).currentCheckpoint).toBe(3);
    });
    expect(await within(progress).findByText('Temporada 1: 3 de 3')).toBeTruthy();

    await user.click(within(progress).getByRole('button', { name: 'Terminar temporada 2' }));
    await waitFor(async () => {
      expect(await saved(db, item.id)).toMatchObject({
        currentCheckpoint: 5,
        status: 'completed',
        progress: 1,
      });
    });
    expect((await saved(db, item.id)).completedAt).toBeTypeOf('number');
  });
});

describe('Item detail', () => {
  it('moves a book by 10 pages, sets a page, and keeps completedAt right with the status', async () => {
    const { db, user, item } = await openDetail((d) =>
      addItem(d, {
        title: 'Libro largo',
        checkpointType: 'pages',
        totalCheckpoints: 300,
        currentCheckpoint: 0,
      }),
    );
    await user.click(screen.getByRole('button', { name: '+10 páginas en Libro largo' }));
    await waitFor(async () => {
      expect(await saved(db, item.id)).toMatchObject({
        currentCheckpoint: 10,
        status: 'in_progress',
      });
    });
    await user.type(screen.getByLabelText('Página actual'), '999');
    await user.click(screen.getByRole('button', { name: 'Guardar avance' }));
    expect(screen.getByText('Escribe un número entero entre 0 y 300.')).toBeTruthy();
    await user.clear(screen.getByLabelText('Página actual'));
    await user.type(screen.getByLabelText('Página actual'), '212');
    await user.click(screen.getByRole('button', { name: 'Guardar avance' }));
    expect(await screen.findByText('Página 212 de 300')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Estado'), 'Terminado');
    await waitFor(async () => {
      expect(await saved(db, item.id)).toMatchObject({
        status: 'completed',
        currentCheckpoint: 300,
        progress: 1,
      });
    });
    expect((await saved(db, item.id)).completedAt).toBeTypeOf('number');
    await user.selectOptions(screen.getByLabelText('Estado'), 'En curso');
    await waitFor(async () => {
      expect((await saved(db, item.id)).status).toBe('in_progress');
    });
    expect((await saved(db, item.id)).completedAt).toBeUndefined();
  });

  it('edits rating, notes and tags', async () => {
    const { db, user, item } = await openDetail((d) =>
      addItem(d, { title: 'Peli', type: 'movie' }),
    );
    await user.click(screen.getByRole('button', { name: '4 estrellas' }));
    await waitFor(async () => {
      expect((await saved(db, item.id)).rating).toBe(4);
    });
    await user.click(screen.getByRole('button', { name: '4 estrellas' }));
    await waitFor(async () => {
      expect((await saved(db, item.id)).rating).toBeUndefined();
    });

    await user.type(screen.getByLabelText('Notas'), '<b>no es html</b>');
    await user.click(screen.getByRole('button', { name: 'Guardar notas' }));
    await waitFor(async () => {
      expect((await saved(db, item.id)).notes).toBe('<b>no es html</b>');
    });

    await user.type(screen.getByLabelText('Nueva etiqueta'), 'Favorita{Enter}');
    expect(await screen.findByText('#Favorita')).toBeTruthy();
    await user.type(screen.getByLabelText('Nueva etiqueta'), 'favorita');
    await user.click(screen.getByRole('button', { name: 'Añadir etiqueta' }));
    expect(screen.getByText('Ya tiene esa etiqueta.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Quitar etiqueta Favorita' }));
    await waitFor(async () => {
      expect((await saved(db, item.id)).tags).toEqual([]);
    });
  });

  it('adds the item to a normal list and takes it out', async () => {
    const { db, user, item } = await openDetail(async (d) => {
      await repos(d).lists.create({ name: 'Mi lista', isPinned: false, type: 'todo' });
      await repos(d).lists.create({
        name: 'Inteligente',
        isPinned: false,
        type: 'todo',
        isSmartList: true,
        smartFilters: {},
      });
      return addItem(d, { title: 'Uno' });
    });
    expect(screen.queryByLabelText('Inteligente')).toBeNull();
    await user.click(await screen.findByLabelText('Mi lista'));
    await waitFor(async () => {
      expect(await repos(db).listEntries.forItem(item.id)).toHaveLength(1);
    });
    await user.click(screen.getByLabelText('Mi lista'));
    await waitFor(async () => {
      expect(await repos(db).listEntries.forItem(item.id)).toHaveLength(0);
    });
  });

  it('creates a manual saga, joins another, reorders with buttons and links to the saga', async () => {
    const { db, user, item } = await openDetail(async (d) => {
      const first = await addItem(d, { title: 'Primero' });
      const other = await addItem(d, { title: 'Otro' });
      await addSaga(d, 'Saga vieja', [first, other]);
      return addItem(d, { title: 'Segundo' });
    });
    await user.type(await screen.findByLabelText('Nombre de la saga nueva'), 'Saga nueva');
    await user.click(screen.getByRole('button', { name: 'Crear saga' }));
    const group = await screen.findByRole('group', { name: 'Saga Saga nueva' });
    expect(within(group).getByRole('link', { name: 'Saga nueva' }).getAttribute('href')).toMatch(
      /^\/sagas\//,
    );
    expect(within(group).getByText('Lugar 1 de 1')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Añadir a una saga'), 'Saga vieja');
    await user.click(screen.getByRole('button', { name: 'Añadir a la saga' }));
    const old = await screen.findByRole('group', { name: 'Saga Saga vieja' });
    expect(within(old).getByText('Lugar 3 de 3')).toBeTruthy();
    expect(within(old).getByRole('button', { name: 'Bajar en Saga vieja' })).toHaveProperty(
      'disabled',
      true,
    );

    await user.click(within(old).getByRole('button', { name: 'Subir en Saga vieja' }));
    expect(await within(old).findByText('Lugar 2 de 3')).toBeTruthy();
    const entries = await repos(db).collectionEntries.forChild(item.id);
    expect(entries.map((e) => e.position).sort()).toEqual([1, 2]);

    await user.click(within(old).getByRole('button', { name: 'Quitar de Saga vieja' }));
    await waitFor(() => {
      expect(screen.queryByRole('group', { name: 'Saga Saga vieja' })).toBeNull();
    });
  });

  it('deletes softly after a confirmation', async () => {
    const { db, user, item } = await openDetail((d) => addItem(d, { title: 'Borrame' }));
    await user.click(screen.getByRole('button', { name: 'Eliminar elemento' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await repos(db).items.get(item.id)).toBeDefined();

    await user.click(screen.getByRole('button', { name: 'Eliminar elemento' }));
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Biblioteca' })).toBeTruthy();
    expect(await repos(db).items.get(item.id)).toBeUndefined();
    expect((await db.items.get(item.id))?.deletedAt).toBeTypeOf('number');
  });

  it('shows not found for a missing item', async () => {
    await renderApp(`/biblioteca/${crypto.randomUUID()}`);
    expect(await screen.findByRole('heading', { name: 'No encontramos esta página' })).toBeTruthy();
  });
});
