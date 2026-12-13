import { collectionEntryId, listEntryId } from '@media-tracker/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';
import { addItem, addSaga } from '../test/seed';

const A = '00000000-0000-4000-8000-000000000001';
const B = '00000000-0000-4000-8000-000000000002';
const group = (name: string) => within(screen.getByRole('group', { name }));

type Style = 'estante' | 'fotograma' | 'portada';

// Two copies of one book: A has the progress and the year; B has a subtitle, a rating, notes,
// another tag and key, and sits in a list and a saga. Opens the merge from the duplicates list.
async function openMerge(style?: Style) {
  const app = await renderApp('/biblioteca', style ? { style } : undefined);
  const { db, user } = app;
  const a = await addItem(db, {
    id: A,
    title: 'Dune',
    year: 1965,
    status: 'in_progress',
    progress: 0.5,
    checkpointType: 'pages',
    currentCheckpoint: 100,
    totalCheckpoints: 200,
    tags: ['clásico'],
    externalKeys: ['olid:OL1W'],
  } as never);
  const b = await addItem(db, {
    id: B,
    title: 'Dune',
    subtitle: 'Edición de bolsillo',
    rating: 4,
    notes: 'Prestado a Ana',
    tags: ['ciencia ficción'],
    externalKeys: ['isbn:9780441172719'],
  } as never);
  const r = repos(db);
  const list = await r.lists.create({ name: 'Pendientes', isPinned: false, type: 'todo' });
  await r.listEntries.link(list.id, b.id, 3);
  const saga = await addSaga(db, 'Crónicas de Arrakis', [b]);

  await user.click(await screen.findByText('Posibles duplicados'));
  await user.click(screen.getByRole('link', { name: /Fusionar/ }));
  await screen.findByRole('heading', { name: 'Fusionar' });
  return { ...app, a, b, list, saga };
}

describe.each(['estante', 'fotograma', 'portada'] as const)('Assisted merge in %s', (style) => {
  it('merges only after confirming, keeping the chosen values and moving the entries', async () => {
    const { db, user, list, saga } = await openMerge(style);
    const r = repos(db);

    // Defaults: more progress stays, empty fields are filled from the other one.
    expect(
      group('Elemento que se conserva').getByRole<HTMLInputElement>('radio', { name: /Elemento A/ })
        .checked,
    ).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Revisar fusión' }));
    expect(screen.getByRole('heading', { name: 'Confirmar fusión' })).toBeTruthy();
    // Nothing is written until the confirmation.
    expect(await r.items.all()).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Volver a elegir' }));
    await user.click(screen.getByRole('button', { name: 'Revisar fusión' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar fusión' }));

    expect(await screen.findByRole('heading', { name: 'Dune' })).toBeTruthy();
    const kept = await r.items.get(A);
    expect(kept).toMatchObject({
      title: 'Dune',
      subtitle: 'Edición de bolsillo',
      year: 1965,
      status: 'in_progress',
      currentCheckpoint: 100,
      rating: 4,
      notes: 'Prestado a Ana',
    });
    expect(kept?.tags.sort()).toEqual(['ciencia ficción', 'clásico']);
    expect(kept?.externalKeys.sort()).toEqual(['isbn:9780441172719', 'olid:OL1W']);
    expect(await r.items.get(B)).toBeUndefined();
    expect((await db.items.get(B))?.deletedAt).toBeTypeOf('number');

    const moved = await r.listEntries.get(await listEntryId(list.id, A));
    expect(moved).toMatchObject({ listId: list.id, itemId: A, position: 3 });
    expect(await r.listEntries.forItem(B)).toHaveLength(0);
    const inSaga = await r.collectionEntries.get(await collectionEntryId(saga.id, A));
    expect(inSaga).toMatchObject({ childId: A, position: 1 });
    expect(await r.collectionEntries.forChild(B)).toHaveLength(0);
  });
});

describe('Assisted merge', () => {
  it('lets you pick the other value for a field and the other item to keep', async () => {
    const { db, user } = await openMerge();
    await user.click(group('Elemento que se conserva').getByRole('radio', { name: /Elemento B/ }));
    await user.click(group('Estado').getByRole('radio', { name: /Sin empezar/ }));
    await user.click(group('Etiquetas').getByRole('radio', { name: /Elemento A/ }));
    await user.click(screen.getByRole('button', { name: 'Revisar fusión' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar fusión' }));
    await waitFor(async () => {
      expect(await repos(db).items.get(A)).toBeUndefined();
    });
    const kept = await repos(db).items.get(B);
    expect(kept).toMatchObject({ status: 'unstarted', tags: ['clásico'], year: 1965 });
  });

  it('is atomic: if the last write fails, nothing changes', async () => {
    const { db, user } = await openMerge();
    const snapshot = async () => ({
      items: await db.items.toArray(),
      lists: await db.list_entries.toArray(),
      sagas: await db.collection_entries.toArray(),
      outbox: await db.outbox.toArray(),
    });
    const before = await snapshot();
    // The other item is the last thing written; make that write fail.
    db.items.hook('updating', (_mods, key) => {
      if (key === B) throw new Error('disk full');
    });

    await user.click(screen.getByRole('button', { name: 'Revisar fusión' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar fusión' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/No se cambió nada/);
    expect(await snapshot()).toEqual(before);
  });

  it('keeps the kept item own entry when it is already in that list', async () => {
    const { db, user, list } = await openMerge();
    const r = repos(db);
    await r.listEntries.link(list.id, A, 9);
    await user.click(screen.getByRole('button', { name: 'Revisar fusión' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar fusión' }));
    await screen.findByRole('heading', { name: 'Dune' });
    expect((await r.listEntries.forList(list.id)).map((e) => [e.itemId, e.position])).toEqual([
      [A, 9],
    ]);
  });

  it('shows plain text for HTML in the values', async () => {
    const app = await renderApp('/biblioteca');
    await addItem(app.db, { id: A, title: '<b>x</b>' } as never);
    await addItem(app.db, { id: B, title: '<b>x</b>', notes: '<img src=x>' } as never);
    await app.user.click(await screen.findByText('Posibles duplicados'));
    await app.user.click(screen.getByRole('link', { name: /Fusionar/ }));
    await screen.findByRole('heading', { name: 'Fusionar' });
    expect(document.querySelector('.merge-form b, .merge-form img')).toBeNull();
    expect(screen.getByText('<img src=x>')).toBeTruthy();
  });

  it('says so when one of the items no longer exists', async () => {
    await renderApp(
      '/fusionar/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002',
    );
    expect(await screen.findByText('No encontramos esta página')).toBeTruthy();
  });
});
