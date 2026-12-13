import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';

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
