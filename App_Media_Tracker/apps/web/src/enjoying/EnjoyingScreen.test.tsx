import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';
import { addItem, addSaga } from '../test/seed';

describe.each(['estante', 'fotograma', 'portada'] as const)('Disfrutando in %s', (style) => {
  it('shows the saga card with book N of M, the next one, and a +10 pages action', async () => {
    const { db, user } = await renderApp('/', { style });
    const one = await addItem(db, { title: 'Primero', status: 'completed', progress: 1 });
    const two = await addItem(db, {
      title: 'Segundo',
      status: 'in_progress',
      checkpointType: 'pages',
      totalCheckpoints: 300,
      currentCheckpoint: 100,
      progress: 1 / 3,
    });
    await addItem(db, { title: 'Tercero' });
    await addSaga(db, 'Saga de prueba', [one, two, await addItem(db, { title: 'Cuarto' })], 7);

    const card = await screen.findByRole('article', { name: 'Saga Saga de prueba' });
    expect(within(card).getByText('libro 2 de 7')).toBeTruthy();
    expect(within(card).getByRole('link', { name: 'Segundo' })).toBeTruthy();
    expect(within(card).getByText('Página 100 de 300')).toBeTruthy();
    expect(await within(card).findByRole('link', { name: 'Cuarto' })).toBeTruthy(); // next

    await user.click(within(card).getByRole('button', { name: '+10 páginas en Segundo' }));
    await waitFor(async () => {
      expect((await repos(db).items.get(two.id))?.currentCheckpoint).toBe(110);
    });
    expect(await within(card).findByText('Página 110 de 300')).toBeTruthy();
  });
});

describe('Disfrutando', () => {
  it('lists plain in-progress items with +1, finishing the item at the total', async () => {
    const { db, user } = await renderApp('/');
    const show = await addItem(db, {
      title: 'Serie de prueba',
      type: 'tv_show',
      status: 'in_progress',
      checkpointType: 'episodes',
      totalCheckpoints: 2,
      currentCheckpoint: 1,
      progress: 0.5,
    });
    await addItem(db, { title: 'Sin empezar' });
    await user.click(await screen.findByRole('button', { name: '+1 en Serie de prueba' }));
    await waitFor(async () => {
      expect(await repos(db).items.get(show.id)).toMatchObject({
        status: 'completed',
        currentCheckpoint: 2,
        progress: 1,
      });
    });
    expect((await repos(db).items.get(show.id))?.completedAt).toBeTypeOf('number');
    expect(await screen.findByText('No tienes nada en curso.')).toBeTruthy();
    expect(screen.queryByText('Sin empezar')).toBeNull();
  });
});
