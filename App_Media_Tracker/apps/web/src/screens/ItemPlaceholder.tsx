import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useParams } from 'react-router';
import { STATUS_LABELS, TYPE_LABELS } from '../add/mediaTypes';
import { useDb } from '../db/DatabaseProvider';
import { NotFoundScreen } from './NotFoundScreen';

// Stands in for the detail screen (PR 1.7) so a new item can be seen right after saving it.
export function ItemPlaceholder() {
  const db = useDb();
  const { id = '' } = useParams();
  // null = looked up and absent; undefined = still loading.
  const item = useLiveQuery(() => db.items.get(id).then((row) => row ?? null), [db, id]);
  if (item === undefined) return null;
  if (item === null || item.deletedAt !== undefined) return <NotFoundScreen />;
  return (
    <>
      <h1 className="page-title">{item.title}</h1>
      <div className="card">
        <p>
          {TYPE_LABELS[item.type]} · {STATUS_LABELS[item.status]}
        </p>
        <p className="muted">El detalle llega pronto.</p>
        <Link to="/biblioteca" className="btn">
          Ir a la Biblioteca
        </Link>
      </div>
    </>
  );
}
