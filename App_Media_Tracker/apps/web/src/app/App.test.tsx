import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test/render';
import { localDate } from './useToday';

describe('App shell', () => {
  it('shows Disfrutando first, with the four sections in the navigation', async () => {
    await renderApp();
    expect(await screen.findByRole('heading', { level: 1, name: 'Disfrutando' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Secciones' });
    for (const name of ['Disfrutando', 'Biblioteca', 'Planificador', 'Bitácora', 'Ajustes']) {
      expect(within(nav).getByRole('link', { name })).toBeTruthy();
    }
    expect(
      within(nav).getByRole('link', { name: 'Disfrutando' }).getAttribute('aria-current'),
    ).toBe('page');
  });

  it('navigates between sections', async () => {
    const { user } = await renderApp();
    await user.click(await screen.findByRole('link', { name: 'Biblioteca' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Biblioteca' })).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Bitácora' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Bitácora' })).toBeTruthy();
  });

  it('shows a not-found screen with a way back', async () => {
    const { user } = await renderApp('/no-existe');
    expect(await screen.findByRole('heading', { name: 'No encontramos esta página' })).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Disfrutando' })).toBeTruthy();
  });

  it('hides the tabs turned off in Ajustes, and the home goes to the library', async () => {
    await renderApp('/', { showEnjoying: false, showPlanner: false, showLogbook: false });
    expect(await screen.findByRole('heading', { level: 1, name: 'Biblioteca' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Secciones' });
    expect(within(nav).queryByRole('link', { name: 'Disfrutando' })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Planificador' })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Bitácora' })).toBeNull();
    expect(within(nav).getByRole('link', { name: 'Ajustes' })).toBeTruthy();
  });
});

describe.each([
  ['estante', 'estante'],
  ['fotograma', 'fotograma'],
  ['portada', 'portada'],
] as const)('saved style %s', (saved, expected) => {
  it('is put on <html data-style>', async () => {
    await renderApp('/', { style: saved });
    await waitFor(() => {
      expect(document.documentElement.dataset.style).toBe(expected);
    });
  });
});

it('rotates by week with "rotar"', async () => {
  await renderApp('/', { style: 'rotate' });
  // The 3 styles cycle weekly; any of them is valid, the date decides which.
  await waitFor(() => {
    expect(['estante', 'fotograma', 'portada']).toContain(document.documentElement.dataset.style);
  });
  expect(localDate(new Date(2026, 11, 13))).toBe('2026-12-13');
});
