import type { Exercise } from '@habit-tracker/shared';
import { Link, useNavigate, useParams } from 'react-router';
import { useDb } from '../db/DatabaseProvider';
import { exercisesRepo, type NewExercise } from '../db/exercises-repo';
import { AsyncState } from '../ui/AsyncState';
import { useTimedLiveQuery } from '../ui/useTimedLiveQuery';
import { ExerciseForm } from './ExerciseForm';

// Creates an exercise at /gimnasio/ejercicios/nuevo and edits one at …/:id/editar.
export function ExerciseEditScreen() {
  const { id } = useParams();
  const db = useDb();
  const navigate = useNavigate();
  const query = useTimedLiveQuery<{ exercise: Exercise | undefined }>(
    async () => ({ exercise: id === undefined ? undefined : await db.exercises.get(id) }),
    [db, id],
  );

  const save = async (values: NewExercise) => {
    const repo = exercisesRepo(db);
    const current = query.data?.exercise;
    await repo.save(current ? { ...current, ...values } : values);
    await navigate('/gimnasio/ejercicios');
  };

  // Not found or deleted (undefined !== null covers both).
  const missing = id !== undefined && query.data?.exercise?.deletedAt !== null;

  return (
    <>
      <h1 className="page-title">{id === undefined ? 'Nuevo ejercicio' : 'Editar ejercicio'}</h1>
      <AsyncState
        status={query.state}
        onRetry={query.retry}
        isEmpty={missing}
        empty={
          <div className="empty">
            <p>No encontramos este ejercicio.</p>
            <Link to="/gimnasio/ejercicios" className="button">
              Volver a Ejercicios
            </Link>
          </div>
        }
      >
        {query.data ? <ExerciseForm exercise={query.data.exercise} onSave={save} /> : null}
      </AsyncState>
    </>
  );
}
