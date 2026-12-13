import {
  formatPosition,
  hasSeasonSplit,
  nextToWatch,
  seasonProgress,
  toggleSeason,
  usesCounter,
  type Item,
} from '@media-tracker/shared';
import { useState, type SubmitEvent } from 'react';
import { counterTotal, moveCounter, stepCounter, stepLabel, stepOf } from '../items/actions';
import { QuickStep } from '../items/QuickStep';
import { useDb } from '../db/DatabaseProvider';
import { ItemProgress } from '../ui/Progress';

const UNIT: Record<string, string> = {
  pages: 'Página actual',
  chapters: 'Capítulo actual',
  levels: 'Nivel actual',
  episodes: 'Episodio actual',
  percentage: 'Porcentaje actual',
};

// Exact value of a counter, for a book at page 212 or a long series.
function SetCounter({ item, total, save }: { item: Item; total: number; save: Save }) {
  const db = useDb();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  function submit(event: SubmitEvent) {
    event.preventDefault();
    const n = Number(text);
    if (!/^\d+$/.test(text.trim()) || n > total) {
      setError(`Escribe un número entero entre 0 y ${String(total)}.`);
      return;
    }
    setError('');
    setText('');
    save(() => moveCounter(db, item.id, () => n));
  }
  const label = UNIT[item.checkpointType ?? ''] ?? 'Avance actual';
  return (
    <form className="set-counter" noValidate onSubmit={submit}>
      <div className="form-field">
        <label htmlFor="set-counter">{label}</label>
        <input
          id="set-counter"
          value={text}
          inputMode="numeric"
          autoComplete="off"
          placeholder={String(item.currentCheckpoint ?? 0)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'set-counter-error' : undefined}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
        {error && (
          <p id="set-counter-error" className="field-error">
            {error}
          </p>
        )}
      </div>
      <button type="submit" className="btn">
        Guardar avance
      </button>
    </form>
  );
}

export type Save = (work: () => Promise<unknown>) => void;

export function ProgressSection({ item, save }: { item: Item; save: Save }) {
  const db = useDb();
  const total = counterTotal(item);
  const current = item.currentCheckpoint ?? 0;
  const next = hasSeasonSplit(item) ? nextToWatch(current, item.seasons) : null;
  return (
    <section className="card" aria-labelledby="progress-title">
      <h2 className="section-title" id="progress-title">
        Progreso
      </h2>
      <ItemProgress item={item} />
      {total > 0 && (
        <>
          {hasSeasonSplit(item) && (
            <>
              {next && <p>Siguiente: {formatPosition(next)}</p>}
              <ul className="seasons" aria-label="Temporadas">
                {seasonProgress(current, item.seasons).map((s) => {
                  const done = s.watched >= s.total;
                  return (
                    <li key={s.season}>
                      <span>
                        Temporada {String(s.season)}: {String(s.watched)} de {String(s.total)}
                      </span>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          save(() =>
                            moveCounter(db, item.id, (c) =>
                              toggleSeason(s.season, c, item.seasons),
                            ),
                          );
                        }}
                      >
                        {done
                          ? `Desmarcar temporada ${String(s.season)}`
                          : `Terminar temporada ${String(s.season)}`}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <div className="row-actions">
            <QuickStep item={item} />
            <button
              type="button"
              className="btn"
              aria-label={`Restar ${stepLabel(item).slice(1)} en ${item.title}`}
              disabled={current <= 0}
              onClick={() => {
                save(() => stepCounter(db, item.id, -stepOf(item)));
              }}
            >
              {`−${stepLabel(item).slice(1)}`}
            </button>
          </div>
          {usesCounter(item.checkpointType, total) && (
            <SetCounter item={item} total={total} save={save} />
          )}
        </>
      )}
    </section>
  );
}
