import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test/render';

describe.each(['estante', 'fotograma', 'portada'] as const)('Add menu in %s', (style) => {
  it('lists the 12 types, the four main ones first', async () => {
    const { user } = await renderApp('/biblioteca', { style });
    await user.click(await screen.findByRole('button', { name: 'Añadir' }));
    const menu = screen.getByRole('dialog', { name: '¿Qué quieres añadir?' });
    const names = within(menu)
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(names).toHaveLength(12);
    expect(names.slice(0, 4)).toEqual(['Película', 'Serie', 'Libro', 'Videojuego']);
  });
});

describe('Add menu', () => {
  it('closes with Escape and returns focus to the button', async () => {
    const { user } = await renderApp('/biblioteca');
    const button = await screen.findByRole('button', { name: 'Añadir' });
    await user.click(button);
    expect(screen.getByRole('dialog')).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('links each type to its form and closes when one is chosen', async () => {
    const { user } = await renderApp('/biblioteca');
    await user.click(await screen.findByRole('button', { name: 'Añadir' }));
    const link = screen.getByRole('link', { name: 'Libro' });
    expect(link.getAttribute('href')).toBe('/anadir/book');
    await user.click(link);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
