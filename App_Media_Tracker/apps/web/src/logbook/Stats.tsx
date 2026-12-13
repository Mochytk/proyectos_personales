import {
  buildHighlights,
  computeStats,
  MONTH_NAMES,
  mediaTypeLabelsES,
  type StatsPeriod,
} from '@media-tracker/shared';
import { useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router';
import { useItems, useSagas } from '../db/useItems';
import { AsyncState } from '../ui/AsyncState';
import { stars } from './Logbook';

const formatNumber = (n: number) => n.toLocaleString('es-ES');

interface Bar {
  name: string;
  short: string;
  value: number;
}

// Columns for months or years. The numbers are real text, so the list reads the same without sight.
function Columns({ bars, unit }: { bars: Bar[]; unit: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ul className="cols" aria-label={unit}>
      {bars.map((bar) => (
        <li key={bar.name} style={{ '--v': bar.value / max } as CSSProperties}>
          <span className="n">{bar.value}</span>
          <span className="col" aria-hidden="true" />
          <span aria-hidden="true">{bar.short}</span>
          <span className="sr">{bar.name}</span>
        </li>
      ))}
    </ul>
  );
}

function Rows({
  rows,
  max,
}: {
  rows: { label: string; text: string; value: number }[];
  max: number;
}) {
  return (
    <ul className="hrows">
      {rows.map((row) => (
        <li key={row.text} style={{ '--v': row.value / max } as CSSProperties}>
          <span className="label" aria-hidden="true">
            {row.label}
          </span>
          <span className="track" aria-hidden="true">
            <i />
          </span>
          <span className="n">{row.value}</span>
          <span className="sr">{row.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function StatsScreen() {
  const items = useItems();
  const sagas = useSagas();
  const [chosen, setChosen] = useState<StatsPeriod>();

  if (!items || !sagas) return <AsyncState status="loading" onRetry={() => undefined} />;

  // Until one is picked: this year if something was finished in it, else the latest year, else all.
  const years = computeStats(items, 'all', sagas).years;
  const thisYear = new Date().getFullYear();
  const period: StatsPeriod = chosen ?? (years.includes(thisYear) ? thisYear : (years[0] ?? 'all'));
  const stats = computeStats(items, period, sagas);

  if (years.length === 0) {
    return (
      <div className="card empty">
        <h2 className="card-title">Aún no hay estadísticas</h2>
        <p className="muted">Cuando termines algo, aquí verás cuánto y de qué.</p>
      </div>
    );
  }

  const tiles = [
    { value: formatNumber(stats.total), label: 'Terminados' },
    ...(stats.pages > 0 ? [{ value: formatNumber(stats.pages), label: 'Páginas leídas' }] : []),
    ...(stats.episodes > 0
      ? [{ value: formatNumber(stats.episodes), label: 'Episodios vistos' }]
      : []),
    ...(stats.ratings.average !== undefined
      ? [{ value: stats.ratings.average.toFixed(1).replace('.', ','), label: 'Nota media' }]
      : []),
  ];
  const maxType = Math.max(1, ...stats.byType.map((t) => t.count));
  const maxStars = Math.max(1, ...stats.ratings.counts, stats.ratings.unrated);

  return (
    <>
      <h2 className="section-title">Estadísticas</h2>
      <div className="pills" role="group" aria-label="Periodo">
        {(['all', ...years] as StatsPeriod[]).map((p) => (
          <button
            key={p}
            type="button"
            className="pill"
            aria-pressed={p === period}
            onClick={() => {
              setChosen(p);
            }}
          >
            {p === 'all' ? 'Todo' : p}
          </button>
        ))}
      </div>

      {period !== 'all' && stats.total > 0 && (
        <Link className="btn btn-primary" to={`/bitacora/anio/${String(period)}`}>
          Ver mi {period}
        </Link>
      )}

      <dl className="tiles">
        {tiles.map((tile) => (
          <div key={tile.label} className="tile">
            <dt>{tile.label}</dt>
            <dd>{tile.value}</dd>
          </div>
        ))}
      </dl>

      <section className="card" aria-labelledby="s-time">
        <h3 className="card-title" id="s-time">
          {period === 'all' ? 'Terminados por año' : 'Terminados por mes'}
        </h3>
        <Columns
          unit={period === 'all' ? 'Terminados por año' : 'Terminados por mes'}
          bars={
            period === 'all'
              ? stats.byYear.map((y) => ({
                  name: String(y.year),
                  short: String(y.year).slice(2),
                  value: y.count,
                }))
              : stats.byMonth.map((value, i) => ({
                  name: MONTH_NAMES[i] ?? '',
                  short: (MONTH_NAMES[i] ?? '').slice(0, 1),
                  value,
                }))
          }
        />
      </section>

      <section className="card" aria-labelledby="s-type">
        <h3 className="card-title" id="s-type">
          Por tipo
        </h3>
        <Rows
          max={maxType}
          rows={stats.byType.map(({ type, count }) => ({
            label: mediaTypeLabelsES[type],
            text: `${mediaTypeLabelsES[type]}:`,
            value: count,
          }))}
        />
      </section>

      <section className="card" aria-labelledby="s-rating">
        <h3 className="card-title" id="s-rating">
          Notas
        </h3>
        <Rows
          max={maxStars}
          rows={[
            ...[5, 4, 3, 2, 1].map((n) => ({
              label: stars(n),
              text: `${String(n)} ${n === 1 ? 'estrella' : 'estrellas'}:`,
              value: stats.ratings.counts[n - 1] ?? 0,
            })),
            { label: 'Sin nota', text: 'Sin nota:', value: stats.ratings.unrated },
          ]}
        />
      </section>
    </>
  );
}

// "Tu año": the highlights of one year, the first as a big hero card.
export function YearScreen() {
  const year = Number(useParams().year);
  const items = useItems();
  const sagas = useSagas();
  if (!items || !sagas) return <AsyncState status="loading" onRetry={() => undefined} />;

  const stats = computeStats(items, year, sagas);
  const highlights = buildHighlights(stats);

  return (
    <>
      <h1 className="page-title">Tu {Number.isNaN(year) ? 'año' : year}</h1>
      <Link className="btn" to="/bitacora/estadisticas">
        Volver a Estadísticas
      </Link>
      {highlights.length === 0 ? (
        <div className="card empty">
          <h2 className="card-title">
            No terminaste nada en {Number.isNaN(year) ? 'ese año' : year}
          </h2>
          <p className="muted">Lo que termines ese año aparecerá aquí.</p>
        </div>
      ) : (
        <>
          {highlights.map((card, i) => (
            <section key={card.id} className={i === 0 ? 'hl hero' : 'hl'}>
              <p className="hl-value">{card.value}</p>
              <p className="hl-caption">{card.caption}</p>
              {card.detail && <p className="hl-detail">{card.detail}</p>}
            </section>
          ))}
          {stats.topRated.length > 0 && (
            <section className="card" aria-labelledby="s-top">
              <h2 className="card-title" id="s-top">
                Lo mejor valorado
              </h2>
              <ul className="plan-list">
                {stats.topRated.map((item) => (
                  <li key={item.id} className="log-row">
                    <div>
                      <p className="plan-title">{item.title}</p>
                      <p className="plan-when">{mediaTypeLabelsES[item.type]}</p>
                    </div>
                    <span
                      className="log-stars"
                      role="img"
                      aria-label={`${String(item.rating ?? 0)} de 5 estrellas`}
                    >
                      {stars(item.rating ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
