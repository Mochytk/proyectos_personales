import { finishedAt, MONTH_NAMES, mediaTypeLabelsES, type Item } from '@media-tracker/shared';
import { NavLink, Link, Outlet } from 'react-router';
import { useItems } from '../db/useItems';
import { AsyncState } from '../ui/AsyncState';
import { formatDate } from '../ui/dates';
import '../ui/screens.css';
import './logbook.css';

export const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

// The title and the two views (finished items, stats) that share the Bitácora tab.
export function LogbookLayout() {
  return (
    <>
      <h1 className="page-title">Bitácora</h1>
      <nav className="subnav" aria-label="Vistas de la bitácora">
        <NavLink to="/bitacora" end>
          Terminados
        </NavLink>
        <NavLink to="/bitacora/estadisticas">Estadísticas</NavLink>
      </nav>
      <Outlet />
    </>
  );
}

const monthKey = (ts: number) => {
  const d = new Date(ts);
  return d.getFullYear() * 12 + d.getMonth();
};

function groupByMonth(items: Item[]) {
  const groups: { key: number; title: string; items: Item[] }[] = [];
  for (const item of items) {
    const key = monthKey(finishedAt(item));
    let group = groups.at(-1);
    if (group?.key !== key) {
      const d = new Date(finishedAt(item));
      group = {
        key,
        title: `${MONTH_NAMES[d.getMonth()] ?? ''} ${String(d.getFullYear())}`,
        items: [],
      };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

export function FinishedList() {
  const items = useItems();
  if (!items) return <AsyncState status="loading" onRetry={() => undefined} />;

  const finished = items
    .filter((i) => i.status === 'completed')
    .sort((a, b) => finishedAt(b) - finishedAt(a));

  if (finished.length === 0) {
    return (
      <div className="card empty">
        <h2 className="card-title">Aún no has terminado nada</h2>
        <p className="muted">
          Cuando termines una película, un libro o lo que sea, queda registrado aquí con su fecha.
        </p>
        <Link className="btn btn-primary" to="/">
          Ver lo que tienes en curso
        </Link>
      </div>
    );
  }

  return (
    <>
      {groupByMonth(finished).map((group) => (
        <section key={group.key} className="plan-group" aria-labelledby={`m-${String(group.key)}`}>
          <h2 className="section-title" id={`m-${String(group.key)}`}>
            {group.title} <span className="muted">({group.items.length})</span>
          </h2>
          <ul className="plan-list">
            {group.items.map((item) => (
              <li key={item.id} className="log-row">
                <div>
                  <p className="plan-title">{item.title}</p>
                  <p className="plan-when">
                    {mediaTypeLabelsES[item.type]} · {formatDate(finishedAt(item))}
                  </p>
                </div>
                {item.rating !== undefined && (
                  <span
                    className="log-stars"
                    role="img"
                    aria-label={`${String(item.rating)} de 5 estrellas`}
                  >
                    {stars(item.rating)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
