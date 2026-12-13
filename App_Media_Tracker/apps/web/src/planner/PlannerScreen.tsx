import {
  buildPlannerEntries,
  formatPosition,
  groupEntries,
  type DayBucket,
  type PlannerEntry,
} from '@media-tracker/shared';
import { useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { useItems } from '../db/useItems';
import { AsyncState } from '../ui/AsyncState';
import { formatDate, formatTime, parseDateTime } from '../ui/dates';
import { useNow } from '../ui/useNow';
import '../ui/screens.css';
import './planner.css';

const LABELS: Record<DayBucket, string> = {
  overdue: 'Vencidos',
  today: 'Hoy',
  tomorrow: 'Mañana',
  week: 'Esta semana',
  later: 'Más adelante',
  undated: 'Sin fecha',
};

function whenText({ date, hasTime }: PlannerEntry): string {
  if (date === undefined) return 'Sin fecha';
  return hasTime ? `${formatDate(date)} · ${formatTime(date)}` : formatDate(date);
}

function DateForm(props: { entry: PlannerEntry; onDone: () => void }) {
  const { entry, onDone } = props;
  const db = useDb();
  const [date, setDate] = useState(entry.date === undefined ? '' : formatDate(entry.date));
  const [time, setTime] = useState(
    entry.date !== undefined && entry.hasTime ? formatTime(entry.date) : '',
  );
  const [error, setError] = useState<string>();

  const save = (patch: { dueDate?: number | undefined; dueHasTime?: boolean | undefined }) => {
    repos(db)
      .items.update(entry.item.id, patch)
      .then(onDone, () => {
        setError('No pudimos guardar el cambio. Intenta de nuevo.');
      });
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const due = parseDateTime(date, time);
    if (due === undefined) {
      setError('Escribe la fecha como DD-MM-AAAA, por ejemplo 24-12-2026, y la hora como HH:MM.');
      return;
    }
    save({ dueDate: due, dueHasTime: time !== '' });
  };

  return (
    <form className="date-form" onSubmit={submit}>
      <label>
        Fecha (DD-MM-AAAA)
        <input
          className="input"
          inputMode="numeric"
          autoComplete="off"
          placeholder="24-12-2026"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
          }}
        />
      </label>
      <label>
        Hora (opcional)
        <input
          className="input"
          type="time"
          value={time}
          onChange={(e) => {
            setTime(e.target.value);
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="btn btn-primary">
          Guardar fecha
        </button>
        {entry.date !== undefined && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              save({ dueDate: undefined, dueHasTime: undefined });
            }}
          >
            Quitar fecha
          </button>
        )}
        <button type="button" className="btn" onClick={onDone}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function Row({ entry, overdue }: { entry: PlannerEntry; overdue: boolean }) {
  const db = useDb();
  const [editing, setEditing] = useState(false);
  const [failed, setFailed] = useState(false);
  const { item, premiere } = entry;

  const finish = () => {
    setFailed(false);
    repos(db)
      .items.update(item.id, { status: 'completed', progress: 1, completedAt: Date.now() })
      .catch(() => {
        setFailed(true);
      });
  };

  return (
    <li className="plan-row">
      {/* A series premiere is not ticked off: that would mark the whole series as finished. */}
      {premiere ? (
        <span className="plan-mark" aria-hidden="true" />
      ) : (
        <button
          type="button"
          className="plan-check"
          aria-label={`Marcar «${item.title}» como terminado`}
          onClick={finish}
        />
      )}
      <div className="plan-body">
        <p className="plan-title">{item.title}</p>
        <p className={overdue ? 'plan-when late' : 'plan-when'}>
          {premiere ? `Estreno ${formatPosition(premiere)} · ` : ''}
          {whenText(entry)}
        </p>
        {failed && <p role="alert">No pudimos marcarlo como terminado. Intenta de nuevo.</p>}
      </div>
      {!editing && (
        <button
          type="button"
          className="btn plan-edit"
          onClick={() => {
            setEditing(true);
          }}
        >
          {entry.date === undefined ? 'Poner fecha' : 'Cambiar fecha'}
          <span className="sr"> de «{item.title}»</span>
        </button>
      )}
      {editing && (
        <DateForm
          entry={entry}
          onDone={() => {
            setEditing(false);
          }}
        />
      )}
    </li>
  );
}

export function PlannerScreen() {
  const items = useItems();
  const now = useNow();

  if (!items) return <AsyncState status="loading" onRetry={() => undefined} />;
  const groups = groupEntries(buildPlannerEntries(items, now), now);

  return (
    <>
      <h1 className="page-title">Planificador</h1>
      {groups.length === 0 ? (
        <div className="card empty">
          <h2 className="card-title">Nada programado</h2>
          <p className="muted">
            Aquí aparecen tus tareas, tus eventos y lo que tiene fecha. Agrega uno y ponle día y
            hora para no perderle el rastro.
          </p>
          <div className="actions">
            <Link className="btn btn-primary" to="/anadir/task">
              Añadir una tarea
            </Link>
            <Link className="btn" to="/anadir/event">
              Añadir un evento
            </Link>
          </div>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.key} className="plan-group" aria-labelledby={`g-${group.key}`}>
            <h2 className="section-title" id={`g-${group.key}`}>
              {LABELS[group.key]} <span className="muted">({group.entries.length})</span>
            </h2>
            <ul className="plan-list">
              {group.entries.map((entry) => (
                <Row key={entry.item.id} entry={entry} overdue={group.key === 'overdue'} />
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}
