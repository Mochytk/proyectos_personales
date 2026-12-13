import type { Collection, CollectionEntry, Item } from '@media-tracker/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { movedPositions, sortSiblings } from './order';
import type { Save } from './ProgressSection';

// The sagas an item belongs to, and the manual way to build them: create one, add the item to
// an existing one, move it with buttons, take it out. Dragging is not needed.
export function SagasSection(props: {
  item: Item;
  collections: Collection[];
  entries: CollectionEntry[];
  save: Save;
}) {
  const { item, collections, entries, save } = props;
  const db = useDb();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState('');

  const mine = entries.filter((e) => e.childId === item.id && e.childKind === 'item');
  const joined = new Set(mine.map((e) => e.collectionId));
  const available = collections.filter((c) => !joined.has(c.id));
  const siblingsOf = (collectionId: string) =>
    entries.filter((e) => e.collectionId === collectionId);
  const r = repos(db);
  const append = (collectionId: string) =>
    r.collectionEntries.link(
      collectionId,
      'item',
      item.id,
      Math.max(0, ...siblingsOf(collectionId).map((e) => e.position ?? 0)) + 1,
    );

  function create() {
    const clean = name.trim();
    if (!clean || clean.length > 300) {
      setError('Escribe un nombre de hasta 300 caracteres.');
      return;
    }
    setError('');
    setName('');
    save(async () => {
      const saga = await r.collections.create({ name: clean, kind: item.type, externalKeys: [] });
      await r.collectionEntries.link(saga.id, 'item', item.id, 1);
    });
  }

  return (
    <section className="card" aria-labelledby="sagas-title">
      <h2 className="section-title" id="sagas-title">
        Sagas
      </h2>
      {mine.length === 0 && <p className="muted">No está en ninguna saga.</p>}
      {mine.map((entry) => {
        const saga = collections.find((c) => c.id === entry.collectionId);
        if (!saga) return null;
        const order = sortSiblings(siblingsOf(saga.id));
        const index = order.findIndex((e) => e.id === entry.id);
        const move = (direction: -1 | 1) => {
          save(() =>
            db.transaction('rw', db.collection_entries, db.outbox, () =>
              Promise.all(
                movedPositions(order, entry.id, direction).map((m) =>
                  r.collectionEntries.update(m.id, { position: m.position }),
                ),
              ),
            ),
          );
        };
        return (
          <div key={entry.id} className="saga-row" role="group" aria-label={`Saga ${saga.name}`}>
            <p>
              <Link to={`/sagas/${saga.id}`}>{saga.name}</Link>
            </p>
            <p className="muted">
              Lugar {String(index + 1)} de {String(order.length)}
            </p>
            <div className="row-actions">
              <button
                type="button"
                className="btn"
                disabled={index <= 0}
                aria-label={`Subir en ${saga.name}`}
                onClick={() => {
                  move(-1);
                }}
              >
                Subir
              </button>
              <button
                type="button"
                className="btn"
                disabled={index >= order.length - 1}
                aria-label={`Bajar en ${saga.name}`}
                onClick={() => {
                  move(1);
                }}
              >
                Bajar
              </button>
              <button
                type="button"
                className="btn"
                aria-label={`Quitar de ${saga.name}`}
                onClick={() => {
                  save(() => r.collectionEntries.remove(entry.id));
                }}
              >
                Quitar
              </button>
            </div>
          </div>
        );
      })}

      {available.length > 0 && (
        <div className="row-actions">
          <div className="form-field">
            <label htmlFor="join-saga">Añadir a una saga</label>
            <select
              id="join-saga"
              value={chosen}
              onChange={(e) => {
                setChosen(e.target.value);
              }}
            >
              <option value="">Elige una saga</option>
              {available.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn"
            disabled={!chosen}
            onClick={() => {
              const id = chosen;
              setChosen('');
              save(() => append(id));
            }}
          >
            Añadir a la saga
          </button>
        </div>
      )}

      <div className="row-actions">
        <div className="form-field">
          <label htmlFor="new-saga">Nombre de la saga nueva</label>
          <input
            id="new-saga"
            value={name}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'new-saga-error' : undefined}
            onChange={(e) => {
              setName(e.target.value);
            }}
          />
          {error && (
            <p id="new-saga-error" className="field-error">
              {error}
            </p>
          )}
        </div>
        <button type="button" className="btn" onClick={create}>
          Crear saga
        </button>
      </div>
    </section>
  );
}
