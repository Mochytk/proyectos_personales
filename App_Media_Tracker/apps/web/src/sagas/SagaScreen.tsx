import {
  childrenOf,
  flattenCollection,
  positionOf,
  sagaTotal,
  validateTree,
  type Collection,
  type CollectionEntry,
  type Item,
  type TreeError,
} from '@media-tracker/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type SyntheticEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { NotFoundScreen } from '../screens/NotFoundScreen';
import { AsyncState } from '../ui/AsyncState';
import '../ui/screens.css';
import './sagas.css';

const TREE_MESSAGES: Record<TreeError['code'], string> = {
  cycle: 'No se puede: esa saga ya contiene a esta, y quedaría dentro de sí misma.',
  depth: 'No se puede: las sagas admiten hasta 4 niveles.',
  duplicate_child: 'Ya está en esta saga.',
};
const SAVE_FAILED = 'No pudimos guardar el cambio. Intenta de nuevo.';

interface Data {
  collections: Collection[];
  entries: CollectionEntry[];
  items: Item[];
}

// The first problem that `entries` has and the current tree does not, as a message.
function treeProblem(
  collections: Collection[],
  before: CollectionEntry[],
  after: CollectionEntry[],
) {
  const known = new Set(
    validateTree(collections, before).map((e) => `${e.code}:${e.collectionId}`),
  );
  const found = validateTree(collections, after).find(
    (e) => !known.has(`${e.code}:${e.collectionId}`),
  );
  return found && TREE_MESSAGES[found.code];
}

function Branch(props: {
  parent: Collection;
  data: Data;
  tree: Map<string, CollectionEntry[]>;
  path: string[];
  onMove: (siblings: CollectionEntry[], index: number, delta: -1 | 1) => void;
  onRemove: (entry: CollectionEntry) => void;
}) {
  const { parent, data, tree, path, onMove, onRemove } = props;
  const siblings = tree.get(parent.id) ?? [];
  if (siblings.length === 0) return <p className="muted">Todavía no tiene nada.</p>;
  return (
    <ul className="saga-tree">
      {siblings.map((entry, index) => {
        const sub =
          entry.childKind === 'collection'
            ? data.collections.find((c) => c.id === entry.childId)
            : undefined;
        const item =
          entry.childKind === 'item' ? data.items.find((i) => i.id === entry.childId) : undefined;
        const name = sub?.name ?? item?.title ?? 'Ya no está en tu biblioteca';
        return (
          <li key={entry.id}>
            <div className="saga-row">
              <p className="saga-name">
                {item && <Link to={`/biblioteca/${item.id}`}>{item.title}</Link>}
                {sub && (
                  <>
                    <strong>{sub.name}</strong> <span className="muted">(subsaga)</span>{' '}
                    <Link to={`/sagas/${sub.id}`}>Abrir saga</Link>
                  </>
                )}
                {!item && !sub && <span className="muted">{name}</span>}
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={index === 0}
                  onClick={() => {
                    onMove(siblings, index, -1);
                  }}
                >
                  Subir <span className="sr">«{name}»</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={index === siblings.length - 1}
                  onClick={() => {
                    onMove(siblings, index, 1);
                  }}
                >
                  Bajar <span className="sr">«{name}»</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onRemove(entry);
                  }}
                >
                  Quitar <span className="sr">«{name}» de la saga</span>
                </button>
              </div>
            </div>
            {/* A saved cycle cannot happen through this screen, but a synced file could bring one. */}
            {sub && !path.includes(sub.id) && (
              <Branch {...props} parent={sub} path={[...path, sub.id]} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Details({ saga, onFail }: { saga: Collection; onFail: () => void }) {
  const db = useDb();
  const [name, setName] = useState(saga.name);
  const [count, setCount] = useState(
    saga.plannedCount === undefined ? '' : String(saga.plannedCount),
  );
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    setSaved(false);
    const planned = count.trim() === '' ? undefined : Number(count);
    if (name.trim() === '') {
      setError('Escribe un nombre para la saga.');
      return;
    }
    if (planned !== undefined && !(Number.isInteger(planned) && planned > 0)) {
      setError('El total tiene que ser un número entero mayor que 0, o quedar vacío.');
      return;
    }
    setError(undefined);
    repos(db)
      .collections.update(saga.id, { name: name.trim(), plannedCount: planned })
      .then(() => {
        setSaved(true);
      }, onFail);
  };

  return (
    <form className="card saga-details" onSubmit={submit}>
      <label>
        Nombre
        <input
          className="input"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </label>
      <label>
        Total de obras (opcional)
        <input
          className="input"
          inputMode="numeric"
          autoComplete="off"
          value={count}
          onChange={(e) => {
            setCount(e.target.value);
          }}
        />
      </label>
      <p className="muted">Si lo dejas vacío, se cuentan las que ya tienes.</p>
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">Guardado.</p>}
      <div className="actions">
        <button type="submit" className="btn btn-primary">
          Guardar
        </button>
      </div>
    </form>
  );
}

function SagaBody({ saga, data }: { saga: Collection; data: Data }) {
  const db = useDb();
  const [message, setMessage] = useState<{ text: string; kind: 'alert' | 'status' }>();
  const [itemId, setItemId] = useState('');
  const [subId, setSubId] = useState('');
  const [newName, setNewName] = useState('');

  const tree = childrenOf(data.entries);
  const direct = tree.get(saga.id) ?? [];
  const flat = flattenCollection(saga.id, data.collections, data.entries);
  const total = sagaTotal(saga, flat);
  const titles = new Map(data.items.map((i) => [i.id, i.title]));

  const fail = () => {
    setMessage({ text: SAVE_FAILED, kind: 'alert' });
  };
  const run = (work: Promise<unknown>, done?: string) =>
    work.then(() => {
      setMessage(done ? { text: done, kind: 'status' } : undefined);
    }, fail);

  const nextPosition = Math.max(0, ...direct.map((e) => e.position ?? 0)) + 1;

  // Adds a child unless the tree rules reject it (ADR 0007), then runs `save`.
  const add = (
    kind: 'item' | 'collection',
    childId: string,
    extra: Collection[],
    save: () => Promise<unknown>,
  ) => {
    const candidate: CollectionEntry = {
      id: crypto.randomUUID(),
      createdAt: 0,
      updatedAt: 0,
      collectionId: saga.id,
      childKind: kind,
      childId,
      position: nextPosition,
    };
    const problem = treeProblem([...data.collections, ...extra], data.entries, [
      ...data.entries,
      candidate,
    ]);
    if (problem) setMessage({ text: problem, kind: 'alert' });
    else void run(save());
  };
  const link = (kind: 'item' | 'collection', childId: string) =>
    repos(db).collectionEntries.link(saga.id, kind, childId, nextPosition);

  const move = (siblings: CollectionEntry[], index: number, delta: -1 | 1) => {
    const a = siblings[index];
    const b = siblings[index + delta];
    if (!a || !b) return;
    const order = [...siblings];
    order[index] = b;
    order[index + delta] = a;
    // Swap the two positions when they differ; otherwise number the whole list so order sticks.
    const swap = a.position !== undefined && b.position !== undefined && a.position !== b.position;
    const positions = swap
      ? new Map([
          [a.id, b.position],
          [b.id, a.position],
        ])
      : new Map(order.map((e, i) => [e.id, i + 1]));
    const label = a.childKind === 'item' ? titles.get(a.childId) : undefined;
    const place = order.findIndex((e) => e.id === a.id) + 1;
    return run(
      db.transaction('rw', db.collection_entries, db.outbox, () =>
        Promise.all(
          order
            .filter((e) => positions.get(e.id) !== e.position)
            .map((e) =>
              repos(db).collectionEntries.update(e.id, { position: positions.get(e.id) }),
            ),
        ),
      ),
      `${label ?? 'Elemento'} quedó en el lugar ${String(place)} de ${String(order.length)}.`,
    );
  };

  const taken = new Set(direct.map((e) => e.childId));
  const itemChoices = data.items.filter((i) => !taken.has(i.id));
  const subChoices = data.collections.filter((c) => !taken.has(c.id));

  return (
    <>
      <details className="saga-edit">
        <summary>Cambiar nombre y total</summary>
        <Details saga={saga} onFail={fail} />
      </details>
      <section className="saga-section" aria-labelledby="saga-order">
        <h2 className="section-title" id="saga-order">
          Orden de lectura
        </h2>
        {flat.length === 0 ? (
          <p className="muted">Cuando añadas elementos, aquí verás el orden completo.</p>
        ) : (
          <ol className="saga-order">
            {flat.map((id) => {
              const title = titles.get(id);
              return (
                <li key={id}>
                  <span className="saga-n">
                    {String(positionOf(id, flat))} de {String(total)}
                  </span>
                  {title === undefined ? (
                    <span className="muted">Ya no está en tu biblioteca</span>
                  ) : (
                    <Link to={`/biblioteca/${id}`}>{title}</Link>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="saga-section" aria-labelledby="saga-tree">
        <h2 className="section-title" id="saga-tree">
          Estructura
        </h2>
        {message && (
          <p className="problem" role={message.kind}>
            {message.text}
          </p>
        )}
        <Branch
          parent={saga}
          data={data}
          tree={tree}
          path={[saga.id]}
          onMove={(s, i, d) => void move(s, i, d)}
          onRemove={(entry) => {
            void run(repos(db).collectionEntries.remove(entry.id));
          }}
        />
        <div className="card saga-add">
          <h3>Añadir a esta saga</h3>
          <div className="saga-add-row">
            <label>
              Elemento
              <select
                value={itemId}
                onChange={(e) => {
                  setItemId(e.target.value);
                }}
              >
                <option value="">Elige uno de tu biblioteca</option>
                {itemChoices.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.title}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn"
              disabled={itemId === ''}
              onClick={() => {
                add('item', itemId, [], () => link('item', itemId));
                setItemId('');
              }}
            >
              Añadir elemento
            </button>
          </div>
          <div className="saga-add-row">
            <label>
              Subsaga existente
              <select
                value={subId}
                onChange={(e) => {
                  setSubId(e.target.value);
                }}
              >
                <option value="">Elige una saga</option>
                {subChoices.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn"
              disabled={subId === ''}
              onClick={() => {
                add('collection', subId, [], () => link('collection', subId));
                setSubId('');
              }}
            >
              Añadir subsaga
            </button>
          </div>
          <form
            className="saga-add-row"
            onSubmit={(event) => {
              event.preventDefault();
              const name = newName.trim();
              if (name === '') {
                setMessage({ text: 'Escribe un nombre para la subsaga.', kind: 'alert' });
                return;
              }
              const id = crypto.randomUUID();
              const draft: Collection = {
                id,
                createdAt: 0,
                updatedAt: 0,
                name,
                normalizedName: '',
                kind: 'mixed',
                externalKeys: [],
              };
              add('collection', id, [draft], async () => {
                await repos(db).collections.create({ id, name, kind: 'mixed', externalKeys: [] });
                await link('collection', id);
              });
              setNewName('');
            }}
          >
            <label>
              Subsaga nueva
              <input
                className="input"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                }}
              />
            </label>
            <button type="submit" className="btn">
              Crear subsaga
            </button>
          </form>
        </div>
      </section>
    </>
  );
}

export function SagaScreen() {
  const db = useDb();
  const { id = '' } = useParams();
  const data = useLiveQuery(async (): Promise<Data> => {
    const r = repos(db);
    return {
      collections: await r.collections.all(),
      entries: await r.collectionEntries.all(),
      items: await r.items.all(),
    };
  }, [db]);

  if (!data) return <AsyncState status="loading" onRetry={() => undefined} />;
  const saga = data.collections.find((c) => c.id === id);
  if (!saga) return <NotFoundScreen />;
  const flat = flattenCollection(saga.id, data.collections, data.entries);
  return (
    <>
      <h1 className="page-title">{saga.name}</h1>
      <p className="page-sub">
        {flat.length === 1 ? '1 elemento' : `${String(flat.length)} elementos`}
        {saga.plannedCount !== undefined && ` de ${String(saga.plannedCount)} en total`}
      </p>
      {/* key: the form keeps its own draft, so a different saga starts it afresh. */}
      <SagaBody key={saga.id} saga={saga} data={data} />
    </>
  );
}
