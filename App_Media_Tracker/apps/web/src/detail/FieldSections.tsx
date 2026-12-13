import type { Item, List, ListEntry } from '@media-tracker/shared';
import { useState } from 'react';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { updateItem } from '../items/actions';
import type { Save } from './ProgressSection';

export function RatingSection({ item, save }: { item: Item; save: Save }) {
  const db = useDb();
  return (
    <section className="card" role="group" aria-labelledby="rating-title">
      <h2 className="section-title" id="rating-title">
        Calificación
      </h2>
      <div className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={n <= (item.rating ?? 0) ? 'star on' : 'star'}
            aria-pressed={item.rating === n}
            aria-label={n === 1 ? '1 estrella' : `${String(n)} estrellas`}
            onClick={() => {
              // Tapping the current rating clears it.
              save(() => updateItem(db, item.id, { rating: item.rating === n ? undefined : n }));
            }}
          >
            <span aria-hidden="true">{n <= (item.rating ?? 0) ? '★' : '☆'}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function NotesSection({ item, save }: { item: Item; save: Save }) {
  const db = useDb();
  const [draft, setDraft] = useState(item.notes ?? '');
  return (
    <section className="card">
      <div className="form-field">
        <label htmlFor="notes">Notas</label>
        <textarea
          id="notes"
          rows={5}
          maxLength={10_000}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
          }}
        />
      </div>
      <div className="row-actions">
        <button
          type="button"
          className="btn"
          disabled={draft === (item.notes ?? '')}
          onClick={() => {
            save(() => updateItem(db, item.id, { notes: draft === '' ? undefined : draft }));
          }}
        >
          Guardar notas
        </button>
      </div>
    </section>
  );
}

export function TagsSection({ item, save }: { item: Item; save: Save }) {
  const db = useDb();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  function add() {
    const tag = text.trim();
    if (!tag || tag.length > 100) {
      setError('Escribe una etiqueta de hasta 100 caracteres.');
      return;
    }
    if (item.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      setError('Ya tiene esa etiqueta.');
      return;
    }
    setError('');
    setText('');
    save(() => updateItem(db, item.id, { tags: [...item.tags, tag] }));
  }
  return (
    <section className="card" aria-labelledby="tags-title">
      <h2 className="section-title" id="tags-title">
        Etiquetas
      </h2>
      {item.tags.length > 0 && (
        <ul className="chips tag-list">
          {item.tags.map((tag) => (
            <li key={tag} className="tag">
              <span>#{tag}</span>
              <button
                type="button"
                aria-label={`Quitar etiqueta ${tag}`}
                onClick={() => {
                  save(() => updateItem(db, item.id, { tags: item.tags.filter((t) => t !== tag) }));
                }}
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="row-actions">
        <div className="form-field">
          <label htmlFor="new-tag">Nueva etiqueta</label>
          <input
            id="new-tag"
            value={text}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'new-tag-error' : undefined}
            onChange={(e) => {
              setText(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
          {error && (
            <p id="new-tag-error" className="field-error">
              {error}
            </p>
          )}
        </div>
        <button type="button" className="btn" onClick={add}>
          Añadir etiqueta
        </button>
      </div>
    </section>
  );
}

// Normal lists only: a smart list fills itself.
export function ListsSection(props: {
  item: Item;
  lists: List[];
  entries: ListEntry[];
  save: Save;
}) {
  const { item, lists, entries, save } = props;
  const db = useDb();
  const normal = lists.filter((l) => !l.isSmartList);
  if (normal.length === 0) return null;
  return (
    <section className="card" role="group" aria-labelledby="lists-title">
      <h2 className="section-title" id="lists-title">
        Listas
      </h2>
      {normal.map((list) => {
        const entry = entries.find((e) => e.listId === list.id);
        return (
          <label key={list.id} className="choice">
            <input
              type="checkbox"
              checked={entry !== undefined}
              onChange={() => {
                const r = repos(db);
                save(() =>
                  entry ? r.listEntries.remove(entry.id) : r.listEntries.link(list.id, item.id),
                );
              }}
            />
            {list.name}
          </label>
        );
      })}
    </section>
  );
}
