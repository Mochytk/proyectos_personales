import type { DuplicateDismissal, Item } from '@media-tracker/shared';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { describeItem } from './describe';
import { duplicatePairs } from './pairs';
import '../ui/screens.css';

// "Posibles duplicados" in Biblioteca (ADR 0008): nothing here changes an item by itself.
export function DuplicatesSection(props: { items: Item[]; dismissals: DuplicateDismissal[] }) {
  const db = useDb();
  const pairs = useMemo(
    () => duplicatePairs(props.items, props.dismissals),
    [props.items, props.dismissals],
  );
  const [failed, setFailed] = useState(false);
  if (pairs.length === 0) return null;

  async function dismiss(a: Item, b: Item) {
    setFailed(false);
    try {
      await repos(db).dismissals.dismiss('item', a.id, b.id);
    } catch {
      setFailed(true);
    }
  }

  return (
    <details className="card dup-section">
      <summary>
        <span className="section-title">Posibles duplicados</span>
        <span className="dup-count" aria-label={`${String(pairs.length)} pares`}>
          {pairs.length}
        </span>
      </summary>
      {failed && (
        <p className="field-error" role="alert">
          No pudimos guardar. Intenta de nuevo.
        </p>
      )}
      <ul className="dup-pairs" aria-label="Pares de posibles duplicados">
        {pairs.map(({ a, b, level }) => (
          <li key={`${a.id}|${b.id}`} className="dup-pair">
            <div className="dup-sides">
              {[a, b].map((item) => (
                <div key={item.id} className="dup-side">
                  <Link to={`/biblioteca/${item.id}`}>{item.title}</Link>
                  <span className="muted">{describeItem(item)}</span>
                </div>
              ))}
            </div>
            <p className="muted">
              {level === 'strong' ? 'Comparten clave externa.' : 'Mismo tipo y título.'}
            </p>
            <div className="row-actions">
              <Link
                className="btn btn-primary"
                to={`/fusionar/${a.id}/${b.id}`}
                aria-label={`Fusionar ${a.title} y ${b.title}`}
              >
                Fusionar
              </Link>
              <button
                type="button"
                className="btn"
                aria-label={`No son duplicados: ${a.title} y ${b.title}`}
                onClick={() => void dismiss(a, b)}
              >
                No son duplicados
              </button>
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
