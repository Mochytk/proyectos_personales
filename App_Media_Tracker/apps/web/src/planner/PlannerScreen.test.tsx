import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { repos } from '../db/repo';
import { renderApp } from '../test/render';
import { seedItem } from '../test/seed';
import { formatDate } from '../ui/dates';

const DAY = 86_400_000;
// Noon, so adding whole days never crosses a date line, whatever the time zone.
const noon = (daysFromNow: number) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d.getTime() + daysFromNow * DAY;
};

const group = async (name: string) =>
  within(await screen.findByRole('region', { name: new RegExp(`^${name}`) }));

describe('Planificador', () => {
  it('lists the groups in order with DD-MM-AAAA dates and optional time', async () => {
    const { db } = await renderApp('/planificador');
    const at = new Date(noon(0));
    at.setHours(23, 59, 0, 0);
    await seedItem(db, 'Pagar la luz', { type: 'task', dueDate: noon(-3) });
    await seedItem(db, 'Cena con Ana', { type: 'event', dueDate: at.getTime(), dueHasTime: true });
    await seedItem(db, 'Peli de mañana', { dueDate: noon(1) });
    await seedItem(db, 'Peli de la semana', { dueDate: noon(4) });
    await seedItem(db, 'Peli lejana', { dueDate: noon(30) });
    await seedItem(db, 'Comprar pilas', { type: 'task' });
    await seedItem(db, 'Sin fecha y no es tarea');

    await waitFor(() => {
      const headings = screen
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent.replace(/\s*\(\d+\)$/, ''));
      expect(headings).toEqual([
        'Vencidos',
        'Hoy',
        'Mañana',
        'Esta semana',
        'Más adelante',
        'Sin fecha',
      ]);
    });

    expect((await group('Vencidos')).getByText(formatDate(noon(-3)))).toBeTruthy();
    expect((await group('Hoy')).getByText(`${formatDate(at.getTime())} · 23:59`)).toBeTruthy();
    expect((await group('Sin fecha')).getByText('Comprar pilas')).toBeTruthy();
    expect(screen.queryByText('Sin fecha y no es tarea')).toBeNull();
  });

  it('sets a date and time on an undated task, saved through the repos', async () => {
    const { db, user } = await renderApp('/planificador');
    const task = await seedItem(db, 'Comprar pilas', { type: 'task' });

    await user.click(await screen.findByRole('button', { name: /Poner fecha/ }));
    await user.type(screen.getByLabelText('Fecha (DD-MM-AAAA)'), '24-12-2099');
    await user.type(screen.getByLabelText('Hora (opcional)'), '18:30');
    await user.click(screen.getByRole('button', { name: 'Guardar fecha' }));

    const later = await group('Más adelante');
    expect(later.getByText('24-12-2099 · 18:30')).toBeTruthy();
    const saved = await repos(db).items.get(task.id);
    expect(saved?.dueDate).toBe(new Date(2099, 11, 24, 18, 30).getTime());
    expect(saved?.dueHasTime).toBe(true);
  });

  it('refuses a date that does not exist and keeps the item as it was', async () => {
    const { db, user } = await renderApp('/planificador');
    const task = await seedItem(db, 'Comprar pilas', { type: 'task' });

    await user.click(await screen.findByRole('button', { name: /Poner fecha/ }));
    await user.type(screen.getByLabelText('Fecha (DD-MM-AAAA)'), '31-02-2099');
    await user.click(screen.getByRole('button', { name: 'Guardar fecha' }));

    expect((await screen.findByRole('alert')).textContent).toContain('DD-MM-AAAA');
    expect((await repos(db).items.get(task.id))?.dueDate).toBeUndefined();
  });

  it('clears the date of an item, which sends a task back to Sin fecha', async () => {
    const { db, user } = await renderApp('/planificador');
    const task = await seedItem(db, 'Pagar la luz', {
      type: 'task',
      dueDate: noon(1),
      dueHasTime: false,
    });

    await user.click(await screen.findByRole('button', { name: /Cambiar fecha/ }));
    await user.click(screen.getByRole('button', { name: 'Quitar fecha' }));

    expect((await group('Sin fecha')).getByText('Pagar la luz')).toBeTruthy();
    const saved = await repos(db).items.get(task.id);
    expect(saved?.dueDate).toBeUndefined();
  });

  it('marks an item as finished and drops it from the list', async () => {
    const { db, user } = await renderApp('/planificador');
    const task = await seedItem(db, 'Pagar la luz', { type: 'task', dueDate: noon(1) });

    await user.click(
      await screen.findByRole('button', { name: 'Marcar «Pagar la luz» como terminado' }),
    );

    await waitFor(() => {
      expect(screen.queryByText('Pagar la luz')).toBeNull();
    });
    const saved = await repos(db).items.get(task.id);
    expect(saved?.status).toBe('completed');
    expect(saved?.completedAt).toBeTypeOf('number');
  });

  it('shows a series premiere without a tick button', async () => {
    const { db } = await renderApp('/planificador');
    const date = new Date(noon(2));
    const iso = `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    await seedItem(db, 'Serie nueva', {
      type: 'tv_show',
      nextEpisode: { date: iso, season: 2, episode: 1 },
    });
    expect(await screen.findByText(/Estreno T2 · E1/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Marcar/ })).toBeNull();
  });

  it('invites to act when there is nothing planned', async () => {
    await renderApp('/planificador');
    expect(await screen.findByRole('heading', { name: 'Nada programado' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Añadir una tarea' }).getAttribute('href')).toBe(
      '/anadir/task',
    );
    expect(screen.getByRole('link', { name: 'Añadir un evento' })).toBeTruthy();
  });
});
