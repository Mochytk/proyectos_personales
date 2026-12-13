import {
  describeFilters,
  matchingItems,
  MEDIA_TYPES,
  STATUSES,
  type Item,
  type List,
  type MediaType,
  type Status,
} from '@media-tracker/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState, type SubmitEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { STATUS_LABELS, TYPE_LABELS } from '../add/mediaTypes';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { DuplicatesSection } from '../duplicates/DuplicatesSection';
import { ConfirmDelete } from '../ui/ConfirmDelete';
import { ItemProgress } from '../ui/Progress';
import { queryItems, SORT_LABELS, type SortKey } from './filters';
import { ListForm } from './ListForm';

function RenameList({ list, onDone }: { list: List; onDone: () => void }) {
  const db = useDb();
  const [name, setName] = useState(list.name);
  const [error, setError] = useState('');
  async function save(event: SubmitEvent) {
    event.preventDefault();
    const clean = name.trim();
    if (!clean || clean.length > 300) {
      setError('Escribe un nombre de hasta 300 caracteres.');
      return;
    }
    try {
      await repos(db).lists.update(list.id, { name: clean });
      onDone();
    } catch {
      setError('No pudimos guardar. Intenta de nuevo.');
    }
  }
  return (
    <form className="row-actions" noValidate onSubmit={(e) => void save(e)}>
      <div className="form-field">
        <label htmlFor="rename">Nuevo nombre</label>
        <input
          id="rename"
          value={name}
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-primary">
        Guardar nombre
      </button>
      <button type="button" className="btn" onClick={onDone}>
        Cancelar
      </button>
    </form>
  );
}

export function LibraryScreen() {
  const db = useDb();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState('');
  const [type, setType] = useState<MediaType | ''>('');
  const [status, setStatus] = useState<Status | ''>('');
  const [sort, setSort] = useState<SortKey>('recent');
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const newListButton = useRef<HTMLButtonElement>(null);

  const data = useLiveQuery(async () => {
    const r = repos(db);
    const [items, lists, entries, dismissals] = await Promise.all([
      r.items.all(),
      r.lists.all(),
      r.listEntries.all(),
      r.dismissals.all(),
    ]);
    return { items, lists, entries, dismissals };
  }, [db]);
  if (!data) return null;

  const { items, lists, entries, dismissals } = data;
  const list = lists.find((l) => l.id === params.get('lista'));
  const select = (id?: string) => {
    setRenaming(false);
    setCreating(false);
    setParams(id ? { lista: id } : {});
  };

  let base: Item[] = items;
  if (list?.isSmartList) base = matchingItems(items, list.smartFilters);
  else if (list) {
    const ids = new Set(entries.filter((e) => e.listId === list.id).map((e) => e.itemId));
    base = items.filter((i) => ids.has(i.id));
  }
  const visible = queryItems(base, { text, type, status, sort });
  const removeFromList = async (item: Item) => {
    if (!list) return;
    const entry = entries.find((e) => e.listId === list.id && e.itemId === item.id);
    if (entry) await repos(db).listEntries.remove(entry.id);
  };

  return (
    <>
      <h1 className="page-title">Biblioteca</h1>

      <DuplicatesSection items={items} dismissals={dismissals} />

      <section className="lists" aria-label="Listas">
        <div className="chips">
          <button
            type="button"
            className="chip"
            aria-pressed={!list}
            onClick={() => {
              select();
            }}
          >
            Todo
          </button>
          {lists.map((l) => (
            <button
              key={l.id}
              type="button"
              className="chip"
              aria-pressed={l.id === list?.id}
              onClick={() => {
                select(l.id);
              }}
            >
              {l.name}
              {l.isSmartList ? ' (inteligente)' : ''}
            </button>
          ))}
          <button
            ref={newListButton}
            type="button"
            className="chip chip-add"
            aria-expanded={creating}
            onClick={() => {
              setCreating(!creating);
            }}
          >
            Nueva lista
          </button>
        </div>
        {creating && (
          <ListForm
            onCreated={(id) => {
              select(id);
              newListButton.current?.focus();
            }}
          />
        )}
      </section>

      {list && (
        <section className="card" aria-label={`Lista ${list.name}`}>
          <h2 className="card-title">{list.name}</h2>
          {list.isSmartList && (
            <p className="muted">Se llena sola: {describeFilters(list.smartFilters).join(' · ')}</p>
          )}
          {renaming ? (
            <RenameList
              list={list}
              onDone={() => {
                setRenaming(false);
              }}
            />
          ) : (
            <div className="row-actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setRenaming(true);
                }}
              >
                Renombrar lista
              </button>
              <ConfirmDelete
                what="lista"
                question={`¿Eliminar la lista «${list.name}»? Los elementos no se borran.`}
                onConfirm={async () => {
                  await db.transaction('rw', db.lists, db.list_entries, db.outbox, async () => {
                    const r = repos(db);
                    await Promise.all(
                      (await r.listEntries.forList(list.id)).map((e) => r.listEntries.remove(e.id)),
                    );
                    await r.lists.remove(list.id);
                  });
                  select();
                }}
              />
            </div>
          )}
        </section>
      )}

      <form
        className="card filters"
        role="search"
        aria-label="Buscar en la biblioteca"
        onSubmit={(e) => {
          e.preventDefault();
        }}
      >
        <div className="form-field">
          <label htmlFor="q">Buscar por título</label>
          <input
            id="q"
            type="search"
            value={text}
            autoComplete="off"
            onChange={(e) => {
              setText(e.target.value);
            }}
          />
        </div>
        <div className="filter-row">
          <div className="form-field">
            <label htmlFor="f-type">Tipo</label>
            <select
              id="f-type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as MediaType | '');
              }}
            >
              <option value="">Todos</option>
              {MEDIA_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="f-status">Estado</label>
            <select
              id="f-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as Status | '');
              }}
            >
              <option value="">Todos</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="f-sort">Orden</label>
            <select
              id="f-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as SortKey);
              }}
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).map((s) => (
                <option key={s} value={s}>
                  {SORT_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>

      {visible.length === 0 ? (
        <div className="card">
          <p>
            {items.length === 0
              ? 'Tu biblioteca está vacía.'
              : base.length === 0
                ? 'Esta lista no tiene elementos.'
                : 'No hay resultados con estos filtros.'}
          </p>
          {items.length === 0 && <p className="muted">Usa el botón Añadir para empezar.</p>}
        </div>
      ) : (
        <ul className="item-list" aria-label="Elementos">
          {visible.map((item) => (
            <li key={item.id} className="card">
              <h2 className="card-title">
                <Link to={`/biblioteca/${item.id}`}>{item.title}</Link>
              </h2>
              <p className="muted">
                {TYPE_LABELS[item.type]} · {STATUS_LABELS[item.status]}
                {item.rating ? ` · ${'★'.repeat(item.rating)}` : ''}
              </p>
              <ItemProgress item={item} />
              {list && !list.isSmartList && (
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn"
                    aria-label={`Quitar ${item.title} de la lista`}
                    onClick={() => {
                      void removeFromList(item);
                    }}
                  >
                    Quitar de la lista
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
