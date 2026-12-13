import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test/render';
import { seedItem } from '../test/seed';

const done = (db: Parameters<typeof seedItem>[0], title: string, when: Date, over = {}) =>
  seedItem(db, title, { status: 'completed', progress: 1, completedAt: when.getTime(), ...over });

describe('Bitácora', () => {
  it('lists finished items by month, newest first, with date and stars', async () => {
    const { db } = await renderApp('/bitacora');
    await done(db, 'Libro viejo', new Date(2025, 2, 10, 12), { type: 'book', rating: 4 });
    await done(db, 'Peli reciente', new Date(2025, 10, 5, 12));
    await done(db, 'Otra peli', new Date(2025, 10, 20, 12));
    await seedItem(db, 'Pendiente');

    await waitFor(() => {
      const headings = screen
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent.replace(/\s*\(\d+\)$/, ''));
      expect(headings).toEqual(['Noviembre 2025', 'Marzo 2025']);
    });

    const march = within(screen.getByRole('region', { name: /^Marzo 2025/ }));
    expect(march.getByText('Libros · 10-03-2025')).toBeTruthy();
    expect(march.getByRole('img', { name: '4 de 5 estrellas' })).toBeTruthy();
    const titles = screen.getAllByText(/peli/i).map((e) => e.textContent);
    expect(titles).toEqual(['Otra peli', 'Peli reciente']);
    expect(screen.queryByText('Pendiente')).toBeNull();
  });

  it('invites to act when nothing is finished', async () => {
    await renderApp('/bitacora');
    expect(await screen.findByRole('heading', { name: 'Aún no has terminado nada' })).toBeTruthy();
  });

  it('keeps the Bitácora tab current inside Estadísticas', async () => {
    const { user } = await renderApp('/bitacora');
    await user.click(await screen.findByRole('link', { name: 'Estadísticas' }));
    expect(await screen.findByRole('heading', { name: 'Aún no hay estadísticas' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Secciones' });
    expect(within(nav).getByRole('link', { name: 'Bitácora' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });
});

describe('Estadísticas', () => {
  const seed = async (db: Parameters<typeof seedItem>[0]) => {
    await done(db, 'A', new Date(2025, 0, 10, 12), {
      type: 'book',
      rating: 5,
      checkpointType: 'pages',
      totalCheckpoints: 300,
    });
    await done(db, 'B', new Date(2025, 0, 20, 12), { rating: 3 });
    await done(db, 'C', new Date(2024, 5, 1, 12), {
      type: 'tv_show',
      checkpointType: 'episodes',
      totalCheckpoints: 12,
    });
  };

  it('computes the latest year by default and switches period', async () => {
    const { db, user } = await renderApp('/bitacora/estadisticas');
    await seed(db);

    expect(await screen.findByRole('button', { name: '2025', pressed: true })).toBeTruthy();
    const tile = (label: string) => screen.getByText(label, { selector: 'dt' }).parentElement;
    expect(tile('Terminados')?.textContent).toContain('2');
    expect(tile('Páginas leídas')?.textContent).toContain('300');
    expect(tile('Nota media')?.textContent).toContain('4,0');
    const months = screen.getByRole('list', { name: 'Terminados por mes' });
    expect(within(months).getByText('Enero').parentElement?.textContent).toContain('2');

    await user.click(screen.getByRole('button', { name: 'Todo' }));
    expect(tile('Terminados')?.textContent).toContain('3');
    expect(tile('Episodios vistos')?.textContent).toContain('12');
    const years = screen.getByRole('list', { name: 'Terminados por año' });
    expect(within(years).getByText('2024').parentElement?.textContent).toContain('1');
  });

  it('has text equivalents for the type and rating bars', async () => {
    const { db } = await renderApp('/bitacora/estadisticas');
    await seed(db);
    expect((await screen.findByText('Libros:')).parentElement?.textContent).toContain('1');
    expect(screen.getByText('5 estrellas:').parentElement?.textContent).toContain('1');
    expect(screen.getByText('Sin nota:').parentElement?.textContent).toContain('0');
  });

  it('shows an empty state with nothing finished', async () => {
    await renderApp('/bitacora/estadisticas');
    expect(await screen.findByRole('heading', { name: 'Aún no hay estadísticas' })).toBeTruthy();
  });
});

describe('Tu año', () => {
  it('opens from Estadísticas with the highlights and the best rated', async () => {
    const { db, user } = await renderApp('/bitacora/estadisticas');
    await done(db, 'A', new Date(2025, 0, 10, 12), {
      type: 'book',
      rating: 5,
      checkpointType: 'pages',
      totalCheckpoints: 300,
    });
    await done(db, 'B', new Date(2025, 0, 20, 12), { type: 'book' });

    await user.click(await screen.findByRole('link', { name: 'Ver mi 2025' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Tu 2025' })).toBeTruthy();
    expect(screen.getByText('elementos terminados')).toBeTruthy();
    expect(screen.getByText('Libros', { selector: '.hl-value' })).toBeTruthy();
    expect(screen.getByText('Enero')).toBeTruthy();
    expect(screen.getByText('páginas leídas')).toBeTruthy();
    const best = within(screen.getByRole('region', { name: 'Lo mejor valorado' }));
    expect(best.getByText('A')).toBeTruthy();
  });

  it('says so when nothing was finished that year', async () => {
    await renderApp('/bitacora/anio/1999');
    expect(await screen.findByRole('heading', { name: 'No terminaste nada en 1999' })).toBeTruthy();
  });
});
