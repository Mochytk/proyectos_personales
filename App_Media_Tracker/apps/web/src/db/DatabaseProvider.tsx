import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AsyncState } from '../ui/AsyncState';
import { openDb, StorageUnavailableError, type MediaDb } from './db';
import { repos } from './repo';

const DbContext = createContext<MediaDb | null>(null);

export function useDb(): MediaDb {
  const db = useContext(DbContext);
  if (!db) throw new Error('useDb must be used inside <DatabaseProvider>');
  return db;
}

type OpenState =
  | { status: 'opening' }
  | { status: 'open'; db: MediaDb }
  | { status: 'unavailable' }
  | { status: 'error' };

interface Props {
  open?: () => Promise<MediaDb>;
  children: ReactNode;
}

// Opens the local database, makes sure the settings row exists and hands the database to the
// screens. Nothing below renders until that is done.
export function DatabaseProvider({ open = openDb, children }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<OpenState>({ status: 'opening' });

  useEffect(() => {
    let cancelled = false;
    let opened: MediaDb | undefined;
    open()
      .then(async (db) => {
        opened = db;
        // Written here, not inside a live query, which cannot write.
        await repos(db).settings.get();
        return db;
      })
      .then(
        (db) => {
          if (cancelled) db.close();
          else setState({ status: 'open', db });
        },
        (error: unknown) => {
          if (cancelled) return;
          setState({ status: error instanceof StorageUnavailableError ? 'unavailable' : 'error' });
        },
      );
    return () => {
      cancelled = true;
      opened?.close();
    };
  }, [open, attempt]);

  const retry = () => {
    setState({ status: 'opening' });
    setAttempt((n) => n + 1);
  };

  if (state.status === 'unavailable') {
    return (
      <div className="problem" role="alert">
        <p>No pudimos abrir el almacenamiento de este dispositivo.</p>
        <p className="detail">
          Pasa en navegación privada o si el navegador bloquea los datos de los sitios. Sin
          almacenamiento, <span translate="no">Al día</span> no puede guardar nada. Sal de la
          navegación privada o permite los datos del sitio, y vuelve a intentar.
        </p>
        <button type="button" className="btn" onClick={retry}>
          Reintentar
        </button>
      </div>
    );
  }
  if (state.status !== 'open') {
    return <AsyncState status={state.status === 'error' ? 'error' : 'loading'} onRetry={retry} />;
  }
  return <DbContext value={state.db}>{children}</DbContext>;
}
