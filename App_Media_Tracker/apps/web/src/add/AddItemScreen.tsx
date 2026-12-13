import {
  findDuplicates,
  Item,
  MediaType,
  STATUSES,
  type DuplicateMatch,
  type Status,
} from '@media-tracker/shared';
import { useEffect, useRef, useState, type SubmitEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { DuplicateWarning } from '../duplicates/DuplicateWarning';
import { NotFoundScreen } from '../screens/NotFoundScreen';
import { STATUS_LABELS, TYPE_LABELS } from './mediaTypes';

// What the form fills in; the rest of the row (id, dates, normalizedTitle) is the repo's job.
const NewItemSchema = Item.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  normalizedTitle: true,
});
type NewItem = ReturnType<typeof NewItemSchema.parse>;

// The one counter a type has besides series seasons: which unit and how to ask for it.
const COUNTERS = {
  book: { checkpointType: 'pages', label: 'Páginas' },
  audiobook: { checkpointType: 'chapters', label: 'Capítulos' },
  video_game: { checkpointType: 'levels', label: 'Niveles' },
} as const;

// Shown next to the field whose path the schema complained about.
const MESSAGES: Record<string, string> = {
  title: 'Escribe un título de hasta 300 caracteres.',
  subtitle: 'El subtítulo admite hasta 300 caracteres.',
  year: 'Escribe el año con 4 cifras, por ejemplo 1999.',
  totalCheckpoints: 'Escribe un número entero, por ejemplo 320.',
  seasons: 'Escribe cuántos episodios tiene, con un número entero mayor que 0.',
};

// Empty means "not given"; anything that is not whole digits becomes NaN, which the schema rejects.
const num = (text: string, pattern = /^\d+$/): number | undefined =>
  text.trim() === '' ? undefined : pattern.test(text.trim()) ? Number(text) : NaN;

function Field(props: { id: string; label: string; error?: string; children: ReactNode }) {
  const { id, label, error, children } = props;
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

const invalid = (id: string, error?: string) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-error` : undefined,
});

export function AddItemScreen() {
  const parsedType = MediaType.safeParse(useParams().type);
  return parsedType.success ? <AddForm type={parsedType.data} /> : <NotFoundScreen />;
}

function AddForm({ type }: { type: MediaType }) {
  const db = useDb();
  const navigate = useNavigate();
  const form = useRef<HTMLFormElement>(null);
  const addSeason = useRef<HTMLButtonElement>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [year, setYear] = useState('');
  const [status, setStatus] = useState<Status>('unstarted');
  const [total, setTotal] = useState('');
  const [seasons, setSeasons] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // What the library already has that looks like this item, and the row to save if you add it anyway.
  const [alike, setAlike] = useState<{ matches: DuplicateMatch[]; row: NewItem } | null>(null);

  // After a failed submit, the first field with an error gets the focus.
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const counter = type in COUNTERS ? COUNTERS[type as keyof typeof COUNTERS] : undefined;

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    setFailed(false);
    const episodes = seasons.map((s) => num(s) ?? NaN);
    const totalCheckpoints =
      type === 'tv_show' && seasons.length > 0
        ? episodes.reduce((sum, n) => sum + n, 0)
        : counter
          ? num(total)
          : undefined;
    const checkpointType =
      type === 'tv_show' && seasons.length > 0 ? 'episodes' : counter?.checkpointType;
    const yearValue = num(year, /^\d{4}$/);
    const done = status === 'completed';
    const parsed = NewItemSchema.safeParse({
      title: title.trim(),
      ...(subtitle.trim() && { subtitle: subtitle.trim() }),
      type,
      status,
      progress: done ? 1 : 0,
      ...(done && { completedAt: Date.now() }),
      ...(yearValue !== undefined && { year: yearValue }),
      ...(totalCheckpoints !== undefined && {
        checkpointType,
        totalCheckpoints,
        currentCheckpoint: done ? totalCheckpoints : 0,
      }),
      ...(type === 'tv_show' && seasons.length > 0 && { seasons: episodes }),
    });
    if (!parsed.success) {
      const found: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const [field, row] = issue.path;
        const message = MESSAGES[String(field)];
        if (message)
          found[row === undefined ? String(field) : `${String(field)}.${String(row)}`] ??= message;
      }
      setErrors(found);
      return;
    }
    setErrors({});
    setAlike(null);
    const r = repos(db);
    try {
      const [items, dismissals] = await Promise.all([r.items.all(), r.dismissals.all()]);
      const matches = findDuplicates(parsed.data, items, dismissals);
      if (matches.length > 0) {
        setAlike({ matches, row: parsed.data });
        return;
      }
    } catch {
      // Not being able to check must not stop you from adding.
    }
    await save(parsed.data, []);
  }

  // "Añadir igual" also dismisses the pair, so it is not offered again (ADR 0008).
  async function save(row: NewItem, matches: DuplicateMatch[]) {
    setFailed(false);
    setSaving(true);
    try {
      // Two writes, not one transaction: dismissing needs a hash (async outside Dexie). If the
      // second fails the item is saved anyway, and the warning just shows again next time.
      const item = await repos(db).items.create(row);
      for (const { item: other } of matches)
        await repos(db).dismissals.dismiss('item', item.id, other.id);
      void navigate(`/biblioteca/${item.id}`);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <>
      <h1 className="page-title">Añadir: {TYPE_LABELS[type].toLowerCase()}</h1>
      <p className="notice" role="note">
        La búsqueda llega pronto. Por ahora, añade a mano.
      </p>
      <form ref={form} className="card add-form" noValidate onSubmit={(e) => void submit(e)}>
        <Field id="title" label="Título" error={errors.title}>
          <input
            {...invalid('title', errors.title)}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
            }}
            autoComplete="off"
            autoFocus
            required
          />
        </Field>
        <Field id="subtitle" label="Subtítulo (opcional)" error={errors.subtitle}>
          <input
            {...invalid('subtitle', errors.subtitle)}
            value={subtitle}
            onChange={(e) => {
              setSubtitle(e.target.value);
            }}
            autoComplete="off"
          />
        </Field>
        <Field id="year" label="Año (opcional)" error={errors.year}>
          <input
            {...invalid('year', errors.year)}
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
            }}
            inputMode="numeric"
            autoComplete="off"
          />
        </Field>
        <Field id="status" label="Estado">
          <select
            id="status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as Status);
            }}
          >
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>

        {counter && (
          <Field id="total" label={`${counter.label} (opcional)`} error={errors.totalCheckpoints}>
            <input
              {...invalid('total', errors.totalCheckpoints)}
              value={total}
              onChange={(e) => {
                setTotal(e.target.value);
              }}
              inputMode="numeric"
              autoComplete="off"
            />
          </Field>
        )}

        {type === 'tv_show' && (
          <fieldset className="field">
            <legend>Temporadas (opcional)</legend>
            {seasons.map((episodes, i) => {
              const error = errors[`seasons.${String(i)}`];
              return (
                <div key={i} className="season-row">
                  <label htmlFor={`season-${String(i)}`}>
                    Episodios de la temporada {String(i + 1)}
                  </label>
                  <input
                    {...invalid(`season-${String(i)}`, error)}
                    value={episodes}
                    onChange={(e) => {
                      setSeasons(seasons.map((s, j) => (j === i ? e.target.value : s)));
                    }}
                    inputMode="numeric"
                    autoComplete="off"
                    autoFocus
                  />
                  <button
                    type="button"
                    className="btn"
                    aria-label={`Quitar temporada ${String(i + 1)}`}
                    onClick={() => {
                      setSeasons(seasons.filter((_, j) => j !== i));
                      addSeason.current?.focus();
                    }}
                  >
                    Quitar
                  </button>
                  {error && (
                    <p id={`season-${String(i)}-error`} className="field-error">
                      {error}
                    </p>
                  )}
                </div>
              );
            })}
            {errors.seasons && <p className="field-error">{errors.seasons}</p>}
            <button
              ref={addSeason}
              type="button"
              className="btn"
              onClick={() => {
                setSeasons([...seasons, '']);
              }}
            >
              Añadir temporada
            </button>
          </fieldset>
        )}

        {alike && (
          <DuplicateWarning
            matches={alike.matches}
            saving={saving}
            onAddAnyway={() => void save(alike.row, alike.matches)}
          />
        )}
        {failed && (
          <p className="problem" role="alert">
            No pudimos guardar. Intenta de nuevo.
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={saving}>
          Guardar
        </button>
      </form>
    </>
  );
}
