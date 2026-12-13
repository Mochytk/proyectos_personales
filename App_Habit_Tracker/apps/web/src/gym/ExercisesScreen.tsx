import { type Exercise, muscleGroupSchema } from '@habit-tracker/shared';
import { Link } from 'react-router';
import { useDb } from '../db/DatabaseProvider';
import { exercisesRepo } from '../db/exercises-repo';
import { AsyncState } from '../ui/AsyncState';
import { useTimedLiveQuery } from '../ui/useTimedLiveQuery';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from './exercise-catalog';

// The catalogue by muscle group, in the order of docs/catalogo-gym.md. Archived exercises
// leave the pickers but keep their history, so they can come back.
export function ExercisesScreen() {
  const db = useDb();
  const repo = exercisesRepo(db);
  const query = useTimedLiveQuery<Exercise[]>(() => exercisesRepo(db).list(), [db]);
  const exercises = query.data ?? [];
  const active = exercises.filter((exercise) => exercise.archivedAt === null);
  const archived = exercises.filter((exercise) => exercise.archivedAt !== null);
  const groups = muscleGroupSchema.options
    .map((group) => ({ group, items: active.filter((e) => e.muscleGroup === group) }))
    .filter(({ items }) => items.length > 0);

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Ejercicios</h1>
        <Link to="/gimnasio/ejercicios/nuevo" className="button button-primary">
          Crear ejercicio
        </Link>
      </div>
      <AsyncState
        status={query.state}
        onRetry={query.retry}
        isEmpty={exercises.length === 0}
        empty={
          <div className="empty">
            <p>Todavía no tienes ejercicios.</p>
          </div>
        }
      >
        {groups.map(({ group, items }) => (
          <section key={group} className="group" aria-labelledby={`group-${group}`}>
            <h2 id={`group-${group}`} className="group-title">
              {MUSCLE_GROUP_LABELS[group]}
            </h2>
            <ul className="rows">
              {items.map((exercise) => (
                <li key={exercise.id} className="row">
                  <div className="row-text">
                    <span className="row-title">{exercise.name}</span>
                    <span className="row-detail">{EQUIPMENT_LABELS[exercise.equipment]}</span>
                  </div>
                  <div className="row-actions">
                    <Link
                      to={`/gimnasio/ejercicios/${exercise.id}/editar`}
                      className="button button-small"
                      aria-label={`Editar ${exercise.name}`}
                    >
                      Editar
                    </Link>
                    <button
                      type="button"
                      className="button button-small"
                      aria-label={`Archivar ${exercise.name}`}
                      onClick={() => void repo.archive(exercise.id)}
                    >
                      Archivar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {archived.length > 0 ? (
          <section className="group" aria-labelledby="group-archived">
            <h2 id="group-archived" className="group-title">
              Archivados
            </h2>
            <ul className="rows">
              {archived.map((exercise) => (
                <li key={exercise.id} className="row row-archived">
                  <div className="row-text">
                    <span className="row-title">{exercise.name}</span>
                    <span className="row-detail">{MUSCLE_GROUP_LABELS[exercise.muscleGroup]}</span>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="button button-small"
                      aria-label={`Reactivar ${exercise.name}`}
                      onClick={() => void repo.unarchive(exercise.id)}
                    >
                      Reactivar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </AsyncState>
    </>
  );
}
