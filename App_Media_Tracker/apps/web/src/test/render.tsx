import { render } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../app/App';
import type { MediaDb } from '../db/db';
import { repos } from '../db/repo';
import { openTestDb } from './db';

// Renders the whole app at `route` over a fresh database, with any `settings` already saved.
export async function renderApp(
  route = '/',
  settings?: Parameters<ReturnType<typeof repos>['settings']['update']>[0],
): Promise<{ db: MediaDb; user: ReturnType<typeof userEvent.setup> }> {
  const db = await openTestDb();
  if (settings) await repos(db).settings.update(settings);
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[route]}>
      <App open={() => Promise.resolve(db)} />
    </MemoryRouter>,
  );
  return { db, user };
}
