import type { MediaType } from '@media-tracker/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { TYPE_LABELS } from '../add/mediaTypes';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { QuickStep } from '../items/QuickStep';
import { coverColor, ItemProgress, Progress, type ProgressUnit } from '../ui/Progress';
import { buildEnjoying, type SagaCard } from './model';

const WORK_WORD: Partial<Record<MediaType | 'mixed', string>> = {
  book: 'libro',
  audiobook: 'audiolibro',
  movie: 'película',
  tv_show: 'serie',
  video_game: 'juego',
  board_game: 'juego',
};

function SagaCardView({ card }: { card: SagaCard }) {
  const { root, works, current, position, total, next } = card;
  const units: ProgressUnit[] = Array.from({ length: Math.max(total, works.length) }, (_, i) => {
    const work = works[i];
    return {
      state:
        !work || work.status === 'unstarted' || work.status === 'abandoned'
          ? 'todo'
          : work.status === 'completed'
            ? 'done'
            : 'now',
      fraction: work?.progress ?? 0,
      ...(work && { color: coverColor(work.id) }),
    };
  });
  return (
    <article className="card saga-card" aria-label={`Saga ${root.name}`}>
      <p className="muted">
        <Link to={`/sagas/${root.id}`}>{root.name}</Link>
      </p>
      <h2 className="card-title">
        <Link to={`/biblioteca/${current.id}`}>{current.title}</Link>
      </h2>
      <p className="saga-position">
        {WORK_WORD[root.kind] ?? 'obra'} {String(position)} de {String(total)}
      </p>
      <Progress units={units} />
      <ItemProgress item={current} />
      <div className="row-actions">
        <QuickStep item={current} />
        {next && (
          <p className="muted">
            Siguiente: <Link to={`/biblioteca/${next.id}`}>{next.title}</Link>
          </p>
        )}
      </div>
    </article>
  );
}

export function EnjoyingScreen() {
  const db = useDb();
  const data = useLiveQuery(async () => {
    const r = repos(db);
    const [items, collections, entries] = await Promise.all([
      r.items.all(),
      r.collections.all(),
      r.collectionEntries.all(),
    ]);
    return buildEnjoying(items, collections, entries);
  }, [db]);
  if (!data) return null;
  const { sagas, singles } = data;

  return (
    <>
      <h1 className="page-title">Disfrutando</h1>
      {sagas.length === 0 && singles.length === 0 && (
        <div className="card">
          <p>No tienes nada en curso.</p>
          <p className="muted">Empieza algo desde tu Biblioteca o añade uno nuevo.</p>
          <Link to="/biblioteca" className="btn">
            Ir a la Biblioteca
          </Link>
        </div>
      )}
      {sagas.map((card) => (
        <SagaCardView key={card.root.id} card={card} />
      ))}
      {singles.map((item) => (
        <article key={item.id} className="card">
          <h2 className="card-title">
            <Link to={`/biblioteca/${item.id}`}>{item.title}</Link>
          </h2>
          <p className="muted">{TYPE_LABELS[item.type]}</p>
          <ItemProgress item={item} />
          <div className="row-actions">
            <QuickStep item={item} />
          </div>
        </article>
      ))}
    </>
  );
}
