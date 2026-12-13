import { STATUSES, type Status } from '@media-tracker/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { STATUS_LABELS, TYPE_LABELS } from '../add/mediaTypes';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { counterTotal, updateItem } from '../items/actions';
import { NotFoundScreen } from '../screens/NotFoundScreen';
import { ConfirmDelete } from '../ui/ConfirmDelete';
import { ListsSection, NotesSection, RatingSection, TagsSection } from './FieldSections';
import { ProgressSection } from './ProgressSection';
import { SagasSection } from './SagasSection';

export function ItemDetailScreen() {
  const db = useDb();
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const [failed, setFailed] = useState(false);
  // null = looked up and absent; undefined = still loading.
  const data = useLiveQuery(async () => {
    const r = repos(db);
    const item = (await r.items.get(id)) ?? null;
    const [lists, listEntries, collections, collectionEntries] = await Promise.all([
      r.lists.all(),
      r.listEntries.forItem(id),
      r.collections.all(),
      r.collectionEntries.all(),
    ]);
    return { item, lists, listEntries, collections, collectionEntries };
  }, [db, id]);
  if (data === undefined) return null;
  const { item, lists, listEntries, collections, collectionEntries } = data;
  if (!item) return <NotFoundScreen />;

  // Failures show in one place; a new save clears the message.
  const save = (work: () => Promise<unknown>) => {
    setFailed(false);
    work().catch(() => {
      setFailed(true);
    });
  };
  const setStatus = (status: Status) => {
    save(() =>
      updateItem(db, item.id, (current) => {
        const total = counterTotal(current);
        return status === 'completed'
          ? { status, progress: 1, ...(total > 0 && { currentCheckpoint: total }) }
          : { status };
      }),
    );
  };

  return (
    <>
      <p>
        <Link to="/biblioteca" className="back-link">
          Biblioteca
        </Link>
      </p>
      <h1 className="page-title">{item.title}</h1>
      <p className="page-sub">
        {[TYPE_LABELS[item.type], item.subtitle, item.year].filter(Boolean).join(' · ')}
      </p>
      {failed && (
        <p className="problem" role="alert">
          No pudimos guardar. Intenta de nuevo.
        </p>
      )}

      <section className="card">
        <div className="form-field">
          <label htmlFor="status">Estado</label>
          <select
            id="status"
            value={item.status}
            onChange={(e) => {
              setStatus(e.target.value as Status);
            }}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      </section>

      <ProgressSection item={item} save={save} />
      <RatingSection item={item} save={save} />
      <NotesSection item={item} save={save} />
      <TagsSection item={item} save={save} />
      <ListsSection item={item} lists={lists} entries={listEntries} save={save} />
      <SagasSection item={item} collections={collections} entries={collectionEntries} save={save} />

      <section className="card danger">
        <ConfirmDelete
          what="elemento"
          question={`¿Eliminar «${item.title}»? Dejará de verse en tu biblioteca.`}
          onConfirm={async () => {
            await repos(db).items.remove(item.id);
            void navigate('/biblioteca');
          }}
        />
      </section>
    </>
  );
}
