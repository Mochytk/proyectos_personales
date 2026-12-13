import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';
import { addItem, seedItem } from '../test/seed';

const titles = () =>
  within(screen.getByRole('list', { name: 'Elementos' }))
    .getAllByRole('heading')
    .map((h) => h.textContent);

describe.each(['estante', 'fotograma', 'portada'] as const)('Biblioteca in %s', (style) => {
  it('searches, filters by type and status, and sorts', async () => {
    const { db, user } = await renderApp('/biblioteca', { style });
    await addItem(db, { title: 'Árbol de prueba' });
    await addItem(db, { title: 'Zeta', type: 'movie', status: 'completed', progress: 1 });
    await addItem(db, { title: 'Beta', status: 'completed', progress: 1 });
    await screen.findByText('Zeta');

    await user.type(screen.getByLabelText('Buscar por título'), 'ARBOL');
    expect(titles()).toEqual(['Árbol de prueba']);
    await user.clear(screen.getByLabelText('Buscar por título'));

    await user.selectOptions(screen.getByLabelText('Tipo'), 'Libro');
    await user.selectOptions(screen.getByLabelText('Estado'), 'Terminado');
    expect(titles()).toEqual(['Beta']);
    await user.selectOptions(screen.getByLabelText('Tipo'), 'Todos');
    await user.selectOptions(screen.getByLabelText('Estado'), 'Todos');

    await user.selectOptions(screen.getByLabelText('Orden'), 'A a Z');
    expect(titles()).toEqual(['Árbol de prueba', 'Beta', 'Zeta']);
    await user.type(screen.getByLabelText('Buscar por título'), 'nada');
    expect(screen.getByText('No hay resultados con estos filtros.')).toBeTruthy();
  });
});

describe('Listas', () => {
  it('creates, renames, fills and deletes a normal list', async () => {
    const { db, user } = await renderApp('/biblioteca');
    const item = await addItem(db, { title: 'Uno' });
    await addItem(db, { title: 'Dos' });
    await screen.findByText('Uno');

    await user.click(screen.getByRole('button', { name: 'Nueva lista' }));
    await user.click(screen.getByRole('button', { name: 'Crear lista' }));
    expect(screen.getByRole('alert').textContent).toContain('Escribe un nombre');
    await user.type(screen.getByLabelText('Nombre de la lista'), 'Pendientes');
    await user.click(screen.getByRole('button', { name: 'Crear lista' }));
    expect(await screen.findByRole('region', { name: 'Lista Pendientes' })).toBeTruthy();
    expect(screen.getByText('Esta lista no tiene elementos.')).toBeTruthy();

    const [list] = await repos(db).lists.all();
    if (!list) throw new Error('list not created');
    await repos(db).listEntries.link(list.id, item.id);
    expect(await screen.findByText('Uno')).toBeTruthy();
    expect(screen.queryByText('Dos')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Quitar Uno de la lista' }));
    expect(await screen.findByText('Esta lista no tiene elementos.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Renombrar lista' }));
    await user.clear(screen.getByLabelText('Nuevo nombre'));
    await user.type(screen.getByLabelText('Nuevo nombre'), 'Para después');
    await user.click(screen.getByRole('button', { name: 'Guardar nombre' }));
    expect(await screen.findByRole('region', { name: 'Lista Para después' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Eliminar lista' }));
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: /^Lista / })).toBeNull();
    });
    expect(await repos(db).lists.all()).toEqual([]);
    expect(screen.getByText('Dos')).toBeTruthy();
  });

  it('fills a smart list with the shared filters', async () => {
    const { db, user } = await renderApp('/biblioteca');
    await addItem(db, { title: 'Libro bueno', rating: 5 });
    await addItem(db, { title: 'Libro regular', rating: 2 });
    await addItem(db, { title: 'Peli buena', type: 'movie', rating: 5 });
    await addItem(db, { title: 'Libro terminado', rating: 5, status: 'completed' });
    await screen.findByText('Libro bueno');

    await user.click(screen.getByRole('button', { name: 'Nueva lista' }));
    await user.type(screen.getByLabelText('Nombre de la lista'), 'Libros top');
    await user.click(screen.getByLabelText(/Lista inteligente/));
    await user.click(screen.getByLabelText('Libros'));
    await user.selectOptions(screen.getByLabelText('Calificación mínima'), '★★★★ o más');
    await user.click(screen.getByRole('button', { name: 'Crear lista' }));

    const region = await screen.findByRole('region', { name: 'Lista Libros top' });
    expect(within(region).getByText(/Libros · ★★★★ o más/)).toBeTruthy();
    expect(titles()).toEqual(['Libro bueno']);
    expect(screen.queryByRole('button', { name: /Quitar/ })).toBeNull();
  });
});

describe('Possible duplicates', () => {
  it('counts each pair once, skips deleted rows, and dismisses a pair', async () => {
    const { db, user } = await renderApp('/biblioteca');
    await seedItem(db, 'Dune', { year: 2021 });
    await seedItem(db, 'Dune', { year: 2021 });
    await seedItem(db, 'Dune', { year: 1984 });
    const gone = await seedItem(db, 'Dune', { year: 2021 });
    await repos(db).items.remove(gone.id);
    await seedItem(db, 'Otra cosa');

    const summary = await screen.findByText('Posibles duplicados');
    expect(screen.getByLabelText('1 pares').textContent).toBe('1');
    await user.click(summary);
    expect(screen.getByText('Mismo tipo y título.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /No son duplicados/ }));

    await waitFor(() => {
      expect(screen.queryByText('Posibles duplicados')).toBeNull();
    });
    const [dismissal] = await repos(db).dismissals.all();
    expect(dismissal?.entityKind).toBe('item');
  });

  it('shows nothing when there are no pairs', async () => {
    const { db } = await renderApp('/biblioteca');
    await seedItem(db, 'Dune');
    await seedItem(db, 'Arrival');
    await screen.findByText('Dune');
    expect(screen.queryByText('Posibles duplicados')).toBeNull();
  });
});
