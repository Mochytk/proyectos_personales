import {
  MEDIA_TYPES,
  mediaTypeLabelsES,
  sanitizeSmartFilters,
  STALE_DAY_OPTIONS,
  STATUSES,
  statusLabelsES,
  toggleValue,
  type MediaType,
  type SmartFilters,
  type Status,
} from '@media-tracker/shared';
import { useState, type SubmitEvent } from 'react';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';

// Creates a normal list, or a smart one whose filters are the shared SmartFilters.
export function ListForm({ onCreated }: { onCreated: (id: string) => void }) {
  const db = useDb();
  const [name, setName] = useState('');
  const [smart, setSmart] = useState(false);
  const [types, setTypes] = useState<MediaType[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [minRating, setMinRating] = useState('');
  const [staleDays, setStaleDays] = useState('');
  const [tags, setTags] = useState('');
  const [error, setError] = useState('');

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const clean = name.trim();
    if (!clean || clean.length > 300) {
      setError('Escribe un nombre de hasta 300 caracteres.');
      return;
    }
    setError('');
    const filters: SmartFilters | undefined = smart
      ? sanitizeSmartFilters({
          types,
          statuses,
          minRating: minRating ? Number(minRating) : undefined,
          staleDays: staleDays ? Number(staleDays) : undefined,
          tags: tags.split(','),
        })
      : undefined;
    try {
      const list = await repos(db).lists.create({
        name: clean,
        isPinned: false,
        type: 'todo',
        ...(smart && { isSmartList: true, smartFilters: filters ?? {} }),
      });
      onCreated(list.id);
    } catch {
      setError('No pudimos guardar. Intenta de nuevo.');
    }
  }

  return (
    <form className="card add-form" noValidate onSubmit={(e) => void submit(e)}>
      <div className="form-field">
        <label htmlFor="list-name">Nombre de la lista</label>
        <input
          id="list-name"
          value={name}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'list-name-error' : undefined}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
        {error && (
          <p id="list-name-error" className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <label className="choice">
        <input
          type="checkbox"
          checked={smart}
          onChange={(e) => {
            setSmart(e.target.checked);
          }}
        />
        Lista inteligente (se llena sola con filtros)
      </label>
      {smart && (
        <>
          <fieldset className="field">
            <legend>Tipos</legend>
            <div className="chips">
              {MEDIA_TYPES.map((type) => (
                <label key={type} className="choice">
                  <input
                    type="checkbox"
                    checked={types.includes(type)}
                    onChange={() => {
                      setTypes(toggleValue(types, type));
                    }}
                  />
                  {mediaTypeLabelsES[type]}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="field">
            <legend>Estados</legend>
            <div className="chips">
              {STATUSES.map((status) => (
                <label key={status} className="choice">
                  <input
                    type="checkbox"
                    checked={statuses.includes(status)}
                    onChange={() => {
                      setStatuses(toggleValue(statuses, status));
                    }}
                  />
                  {statusLabelsES[status]}
                </label>
              ))}
            </div>
            <p className="muted">Sin estados, la lista muestra todo lo pendiente.</p>
          </fieldset>
          <div className="form-field">
            <label htmlFor="list-rating">Calificación mínima</label>
            <select
              id="list-rating"
              value={minRating}
              onChange={(e) => {
                setMinRating(e.target.value);
              }}
            >
              <option value="">Cualquiera</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {'★'.repeat(n)} o más
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="list-stale">Sin tocar desde hace</label>
            <select
              id="list-stale"
              value={staleDays}
              onChange={(e) => {
                setStaleDays(e.target.value);
              }}
            >
              <option value="">Sin límite</option>
              {STALE_DAY_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {String(n)} días o más
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="list-tags">Etiquetas (separadas por comas)</label>
            <input
              id="list-tags"
              value={tags}
              autoComplete="off"
              onChange={(e) => {
                setTags(e.target.value);
              }}
            />
          </div>
        </>
      )}
      <button type="submit" className="btn btn-primary">
        Crear lista
      </button>
    </form>
  );
}
