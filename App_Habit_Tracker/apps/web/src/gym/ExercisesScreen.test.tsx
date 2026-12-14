import { seedId } from '@habit-tracker/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../test/render';

describe('ExercisesScreen', () => {
  it('groups the starting catalogue by muscle group, in the catalogue order', async () => {
    await renderRoute('/gimnasio/ejercicios');

    const chest = await screen.findByRole('region', { name: 'Pecho' });
    expect(within(chest).getAllByRole('listitem')).toHaveLength(5);
    expect(within(chest).getByText('Flexiones de brazos')).toBeTruthy();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      'Pecho',
      'Espalda',
      'Hombros',
      'Bíceps',
      'Tríceps',
      'Cuádriceps',
      'Isquiotibiales',
      'Glúteos',
      'Pantorrillas',
      'Core',
    ]);
  });

  it('archives an exercise and brings it back', async () => {
    const user = userEvent.setup();
    const { db } = await renderRoute('/gimnasio/ejercicios');

    await user.click(await screen.findByRole('button', { name: 'Archivar Dominadas' }));

    const archived = await screen.findByRole('region', { name: 'Archivados' });
    expect(within(archived).getByText('Dominadas')).toBeTruthy();
    const id = await seedId('exercise', 'pull-up');
    expect((await db.exercises.get(id))?.archivedAt).not.toBeNull();

    await user.click(within(archived).getByRole('button', { name: 'Reactivar Dominadas' }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Archivados' })).toBeNull();
    });
  });
});

describe('ExerciseEditScreen', () => {
  it('creates an exercise and shows it in its group', async () => {
    const user = userEvent.setup();
    await renderRoute('/gimnasio/ejercicios/nuevo');

    await user.type(await screen.findByLabelText('Nombre'), 'Remo T');
    await user.selectOptions(screen.getByLabelText('Grupo muscular'), 'Espalda');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    const back = await screen.findByRole('region', { name: 'Espalda' });
    expect(within(back).getByText('Remo T')).toBeTruthy();
  });

  it('shows the schema message for an empty name and focuses the field', async () => {
    const user = userEvent.setup();
    await renderRoute('/gimnasio/ejercicios/nuevo');

    await user.click(await screen.findByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Escribe un nombre.')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText('Nombre'));
  });

  it('edits a catalogue exercise in place', async () => {
    const user = userEvent.setup();
    const id = await seedId('exercise', 'leg-press');
    const { db } = await renderRoute(`/gimnasio/ejercicios/${id}/editar`);

    const name = await screen.findByLabelText('Nombre');
    expect((name as HTMLInputElement).value).toBe('Prensa de piernas');
    await user.clear(name);
    await user.type(name, 'Prensa 45°');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await screen.findByRole('heading', { name: 'Ejercicios' });
    expect((await db.exercises.get(id))?.name).toBe('Prensa 45°');
  });
});
