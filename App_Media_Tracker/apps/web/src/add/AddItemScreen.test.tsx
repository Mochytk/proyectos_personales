import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';
import { seedItem } from '../test/seed';

describe.each(['estante', 'fotograma', 'portada'] as const)('Add form in %s', (style) => {
  it('saves a series with its seasons and shows it', async () => {
    const { db, user } = await renderApp('/anadir/tv_show', { style });
    await user.type(await screen.findByLabelText('Título'), 'Serie de prueba');
    await user.click(screen.getByRole('button', { name: 'Añadir temporada' }));
    await user.type(screen.getByLabelText('Episodios de la temporada 1'), '10');
    await user.click(screen.getByRole('button', { name: 'Añadir temporada' }));
    await user.type(screen.getByLabelText('Episodios de la temporada 2'), '8');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('heading', { name: 'Serie de prueba' })).toBeTruthy();
    const [item] = await repos(db).items.all();
    expect(item).toMatchObject({
      type: 'tv_show',
      status: 'unstarted',
      seasons: [10, 8],
      checkpointType: 'episodes',
      totalCheckpoints: 18,
      currentCheckpoint: 0,
      progress: 0,
    });
  });
});

describe('Add form', () => {
  it('saves a finished book with its pages', async () => {
    const { db, user } = await renderApp('/anadir/book');
    await user.type(await screen.findByLabelText('Título'), 'Libro de prueba');
    await user.type(screen.getByLabelText('Páginas (opcional)'), '320');
    await user.type(screen.getByLabelText('Año (opcional)'), '1999');
    await user.selectOptions(screen.getByLabelText('Estado'), 'Terminado');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('heading', { name: 'Libro de prueba' });
    const [item] = await repos(db).items.all();
    expect(item).toMatchObject({
      type: 'book',
      year: 1999,
      checkpointType: 'pages',
      totalCheckpoints: 320,
      currentCheckpoint: 320,
      progress: 1,
      status: 'completed',
    });
    expect(item?.completedAt).toBeTypeOf('number');
  });

  it('shows Spanish errors next to the fields and saves nothing', async () => {
    const { db, user } = await renderApp('/anadir/book');
    await user.type(await screen.findByLabelText('Año (opcional)'), '99');
    await user.type(screen.getByLabelText('Páginas (opcional)'), 'muchas');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    const title = screen.getByLabelText('Título');
    expect(title.getAttribute('aria-invalid')).toBe('true');
    expect(title.getAttribute('aria-describedby')).toBe('title-error');
    expect(document.getElementById('title-error')?.textContent).toMatch(/Escribe un título/);
    expect(screen.getByText(/Escribe el año con 4 cifras/)).toBeTruthy();
    expect(screen.getByText(/Escribe un número entero/)).toBeTruthy();
    // The first invalid field gets the focus.
    expect(document.activeElement).toBe(title);
    expect(await repos(db).items.all()).toHaveLength(0);
  });

  it('rejects an empty season and lets you remove it', async () => {
    const { user } = await renderApp('/anadir/tv_show');
    await user.type(await screen.findByLabelText('Título'), 'Serie de prueba');
    await user.click(screen.getByRole('button', { name: 'Añadir temporada' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(screen.getByText(/Escribe cuántos episodios tiene/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Quitar temporada 1' }));
    expect(screen.queryByLabelText('Episodios de la temporada 1')).toBeNull();
  });

  it('only asks for what the type has', async () => {
    await renderApp('/anadir/movie');
    await screen.findByLabelText('Título');
    expect(screen.queryByLabelText('Páginas (opcional)')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Añadir temporada' })).toBeNull();
    expect(screen.getByText(/La búsqueda llega pronto/)).toBeTruthy();
  });

  it('does not know unknown types', async () => {
    await renderApp('/anadir/nope');
    expect(await screen.findByText('No encontramos esta página')).toBeTruthy();
  });

  it('keeps the page plain text for a title with HTML', async () => {
    const { user } = await renderApp('/anadir/movie');
    await user.type(await screen.findByLabelText('Título'), '<b>x</b>');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    const heading = await screen.findByRole('heading', { name: '<b>x</b>' });
    await waitFor(() => {
      expect(heading.querySelector('b')).toBeNull();
    });
  });
});

describe.each(['estante', 'fotograma', 'portada'] as const)('Duplicate warning in %s', (style) => {
  async function fillDune(user: Awaited<ReturnType<typeof renderApp>>['user']) {
    await user.type(await screen.findByLabelText('Título'), 'Dune');
    await user.type(screen.getByLabelText('Año (opcional)'), '2021');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
  }

  it('warns before saving and opens the existing item', async () => {
    const { db, user } = await renderApp('/anadir/movie', { style });
    const existing = await seedItem(db, 'Dune', { year: 2021, status: 'in_progress' });
    await fillDune(user);

    expect(await screen.findByText(/Ya tienes algo parecido/)).toBeTruthy();
    expect(screen.getByText(/película, 2021, en curso/)).toBeTruthy();
    const open = screen.getByRole('link', { name: 'Abrir el existente' });
    expect(document.activeElement).toBe(open);
    expect(await repos(db).items.all()).toHaveLength(1);

    await user.click(open);
    expect(await screen.findByRole('heading', { name: 'Dune' })).toBeTruthy();
    expect(await repos(db).items.all()).toHaveLength(1);
    expect(existing.id).toBeTruthy();
  });

  it('adds anyway and remembers the pair as not duplicates', async () => {
    const { db, user } = await renderApp('/anadir/movie', { style });
    const existing = await seedItem(db, 'Dune', { year: 2021 });
    await fillDune(user);
    await user.click(await screen.findByRole('button', { name: 'Añadir igual' }));

    await screen.findByRole('heading', { name: 'Dune' });
    const items = await repos(db).items.all();
    expect(items).toHaveLength(2);
    const dismissals = await repos(db).dismissals.all();
    expect(dismissals).toHaveLength(1);
    expect(new Set([dismissals[0]?.aId, dismissals[0]?.bId])).toEqual(
      new Set(items.map((i) => i.id)),
    );
    expect(items.map((i) => i.id)).toContain(existing.id);
  });

  it('does not warn about a remake from another year', async () => {
    const { db, user } = await renderApp('/anadir/movie', { style });
    await seedItem(db, 'Dune', { year: 1984 });
    await fillDune(user);
    await screen.findByRole('heading', { name: 'Dune' });
    expect(screen.queryByText(/Ya tienes algo parecido/)).toBeNull();
  });
});
