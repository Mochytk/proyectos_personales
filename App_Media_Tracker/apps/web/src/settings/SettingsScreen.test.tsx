import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';

const LABELS = { estante: 'Estante', fotograma: 'Fotograma', portada: 'Portada' } as const;

describe.each(['estante', 'fotograma', 'portada'] as const)('Ajustes in %s', (style) => {
  it('shows the saved style as chosen and previews the progress', async () => {
    await renderApp('/ajustes', { style });
    const radio = await screen.findByRole('radio', {
      name: LABELS[style],
    });
    await waitFor(() => {
      expect((radio as HTMLInputElement).checked).toBe(true);
    });
    expect(
      screen.getByRole('img', { name: '4 terminados, 1 en curso, 2 pendientes' }),
    ).toBeTruthy();
  });

  it('saves a style change and applies it', async () => {
    const other = style === 'estante' ? 'Fotograma' : 'Estante';
    const { db, user } = await renderApp('/ajustes', { style });
    await user.click(await screen.findByRole('radio', { name: other }));
    await waitFor(async () => {
      expect((await repos(db).settings.get()).style).toBe(other.toLowerCase());
    });
    await waitFor(() => {
      expect(document.documentElement.dataset.style).toBe(other.toLowerCase());
    });
  });
});

describe('Ajustes', () => {
  it('offers the three styles and rotating every week', async () => {
    await renderApp('/ajustes');
    const group = await screen.findByRole('group', { name: 'Estilo' });
    expect(group.querySelectorAll('input[type=radio]')).toHaveLength(4);
    expect(screen.getByRole('radio', { name: 'Rotar cada semana' })).toBeTruthy();
    expect(await screen.findByText(/Esta semana: /)).toBeTruthy();
  });

  it('saves the visible tabs and hides the tab at once', async () => {
    const { db, user } = await renderApp('/ajustes');
    const box = await screen.findByRole('checkbox', { name: 'Planificador' });
    expect((box as HTMLInputElement).checked).toBe(true);
    await user.click(box);
    await waitFor(async () => {
      expect((await repos(db).settings.get()).showPlanner).toBe(false);
    });
    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Planificador' })).toBeNull();
    });
  });
});
