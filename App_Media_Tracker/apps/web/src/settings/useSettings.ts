import { Settings, SETTINGS_ID } from '@media-tracker/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useDb } from '../db/DatabaseProvider';

const DEFAULTS = Settings.parse({ id: SETTINGS_ID, createdAt: 0, updatedAt: 0 });

// The saved settings, live. DatabaseProvider creates the row; until it is read, defaults apply.
export function useSettings(): Settings {
  const db = useDb();
  return useLiveQuery(() => db.settings.get(SETTINGS_ID), [db]) ?? DEFAULTS;
}
