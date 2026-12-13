import type { Item } from '@media-tracker/shared';
import { useState } from 'react';
import { useDb } from '../db/DatabaseProvider';
import { counterTotal, stepCounter, stepLabel, stepOf } from './actions';

// The "+1" / "+10 páginas" button. It never waits for the previous save: each tap is its own
// atomic write (see updateItem), so a double tap adds twice and loses nothing.
export function QuickStep({ item }: { item: Item }) {
  const db = useDb();
  const [failed, setFailed] = useState(false);
  const total = counterTotal(item);
  if (total <= 0) return null;
  return (
    <>
      <button
        type="button"
        className="btn btn-primary"
        aria-label={`${stepLabel(item)} en ${item.title}`}
        disabled={(item.currentCheckpoint ?? 0) >= total}
        onClick={() => {
          setFailed(false);
          stepCounter(db, item.id, stepOf(item)).catch(() => {
            setFailed(true);
          });
        }}
      >
        {stepLabel(item)}
      </button>
      {failed && (
        <p className="field-error" role="alert">
          No pudimos guardar. Intenta de nuevo.
        </p>
      )}
    </>
  );
}
