import {
  equipmentSchema,
  type Exercise,
  fieldErrors,
  muscleGroupSchema,
  type Equipment,
  type MuscleGroup,
} from '@habit-tracker/shared';
import { useId, useRef, useState, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router';
import type { NewExercise } from '../db/exercises-repo';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from './exercise-catalog';

interface Props {
  exercise?: Exercise;
  onSave: (values: NewExercise) => Promise<void>;
}

const FIELD_ORDER = ['name', 'muscleGroup', 'equipment', 'notes'];

// Validation lives in the shared schema; the form shows the messages of the repository's
// parse, as the habit form does.
export function ExerciseForm({ exercise, onSave }: Props) {
  const id = useId();
  const [name, setName] = useState(exercise?.name ?? '');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>(exercise?.muscleGroup ?? 'pecho');
  const [equipment, setEquipment] = useState<Equipment>(exercise?.equipment ?? 'free_weight');
  const [notes, setNotes] = useState(exercise?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await onSave({ name, muscleGroup, equipment, notes: notes.trim() === '' ? null : notes });
    } catch (error) {
      savingRef.current = false;
      setSaving(false);
      const fields = fieldErrors(error);
      if (!fields) {
        setErrors({});
        setProblem('No pudimos guardar el ejercicio. Intenta de nuevo.');
        return;
      }
      flushSync(() => {
        setProblem(null);
        setErrors(fields);
      });
      const first = FIELD_ORDER.find((field) => fields[field] !== undefined);
      if (first) document.getElementById(`${id}-${first}`)?.focus();
    }
  };

  const errorProps = (field: string) =>
    errors[field] === undefined
      ? {}
      : { 'aria-invalid': true, 'aria-describedby': `${id}-${field}-error` };
  const errorText = (field: string) =>
    errors[field] === undefined ? null : (
      <p className="field-error" id={`${id}-${field}-error`}>
        {errors[field]}
      </p>
    );

  return (
    <form className="form" onSubmit={(event) => void submit(event)} noValidate>
      <div className="field">
        <label htmlFor={`${id}-name`}>Nombre</label>
        <input
          id={`${id}-name`}
          name="name"
          value={name}
          maxLength={60}
          autoComplete="off"
          onChange={(event) => {
            setName(event.target.value);
          }}
          {...errorProps('name')}
        />
        {errorText('name')}
      </div>

      <div className="field">
        <label htmlFor={`${id}-muscleGroup`}>Grupo muscular</label>
        <select
          id={`${id}-muscleGroup`}
          name="muscleGroup"
          value={muscleGroup}
          onChange={(event) => {
            setMuscleGroup(muscleGroupSchema.parse(event.target.value));
          }}
        >
          {muscleGroupSchema.options.map((group) => (
            <option key={group} value={group}>
              {MUSCLE_GROUP_LABELS[group]}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="field">
        <legend>Tipo</legend>
        <div className="choices">
          {equipmentSchema.options.map((option) => (
            <label key={option} className="choice">
              <input
                type="radio"
                name={`${id}-equipment`}
                checked={equipment === option}
                onChange={() => {
                  setEquipment(option);
                }}
              />
              {EQUIPMENT_LABELS[option]}
            </label>
          ))}
        </div>
        {equipment === 'bodyweight' ? (
          <p className="field-note">En las series anotas solo el peso agregado (0 sin lastre).</p>
        ) : null}
      </fieldset>

      <div className="field">
        <label htmlFor={`${id}-notes`}>Notas (opcional)</label>
        <textarea
          id={`${id}-notes`}
          name="notes"
          value={notes}
          maxLength={280}
          rows={2}
          onChange={(event) => {
            setNotes(event.target.value);
          }}
          {...errorProps('notes')}
        />
        {errorText('notes')}
      </div>

      {problem === null ? null : (
        <p className="field-error" role="alert">
          {problem}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={saving}>
          Guardar
        </button>
        <Link to="/gimnasio/ejercicios" className="button">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
