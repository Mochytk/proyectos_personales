import { progressText, type Item } from '@media-tracker/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { STATUS_LABELS } from '../add/mediaTypes';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { NotFoundScreen } from '../screens/NotFoundScreen';
import { describeItem } from './describe';
import {
  defaultChoice,
  mergeItems,
  mergePatch,
  MERGE_FIELDS,
  type MergeChoice,
  type MergeFieldId,
  type Side,
} from './merge';
import './merge.css';

// How each field reads in an option; empty fields say so instead of showing a blank.
const SHOW: Record<MergeFieldId, (item: Item) => ReactNode> = {
  title: (i) => i.title,
  subtitle: (i) => i.subtitle,
  year: (i) => i.year,
  status: (i) => STATUS_LABELS[i.status],
  progress: (i) => progressText(i) ?? `${String(Math.round(i.progress * 100))} %`,
  rating: (i) => (i.rating ? `${'★'.repeat(i.rating)} (${String(i.rating)} de 5)` : undefined),
  notes: (i) => i.notes,
};
const show = (value: ReactNode) =>
  value === undefined || value === '' ? <em className="muted">Vacío</em> : value;
const tagsText = (tags: string[]) => (tags.length ? tags.join(', ') : undefined);

function Choice(props: {
  name: string;
  value: string;
  checked: boolean;
  source: string;
  onChange: () => void;
  children: ReactNode;
}) {
  const { name, value, checked, source, onChange, children } = props;
  return (
    <label className="merge-option">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} />
      <span className="merge-value">{children}</span>
      <span className="merge-source muted">{source}</span>
    </label>
  );
}

// Fusión asistida (ADR 0008): two steps, and nothing is written until "Confirmar fusión".
export function MergeScreen() {
  const db = useDb();
  const { a: aId = '', b: bId = '' } = useParams();
  const found = useLiveQuery(
    async () => ({ a: await repos(db).items.get(aId), b: await repos(db).items.get(bId) }),
    [db, aId, bId],
  );
  if (!found) return null;
  if (!found.a || !found.b || aId === bId) return <NotFoundScreen />;
  return <MergeForm a={found.a} b={found.b} />;
}

function MergeForm({ a, b }: { a: Item; b: Item }) {
  const db = useDb();
  const navigate = useNavigate();
  const [choice, setChoice] = useState<MergeChoice>(() => defaultChoice(a, b));
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const from = { a, b };
  const kept = from[choice.keep];
  const gone = from[choice.keep === 'a' ? 'b' : 'a'];
  const patch = mergePatch(a, b, choice);
  const result: Item = { ...kept, ...patch };
  const setField = (id: MergeFieldId, side: Side) => {
    setChoice({ ...choice, fields: { ...choice.fields, [id]: side } });
  };

  async function confirm() {
    setFailed(false);
    setSaving(true);
    try {
      await mergeItems(db, kept, gone, patch);
      void navigate(`/biblioteca/${kept.id}`);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  if (confirming) {
    return (
      <>
        <h1 className="page-title">Confirmar fusión</h1>
        <section className="card merge-summary" aria-label="Cómo quedará">
          <h2 className="card-title">«{result.title}»</h2>
          <dl className="merge-result">
            {MERGE_FIELDS.map(({ id, label }) => (
              <div key={id}>
                <dt>{label}</dt>
                <dd>{show(SHOW[id](result))}</dd>
              </div>
            ))}
            <div>
              <dt>Etiquetas</dt>
              <dd>{show(tagsText(result.tags))}</dd>
            </div>
            <div>
              <dt>Claves externas</dt>
              <dd>{show(tagsText(result.externalKeys))}</dd>
            </div>
          </dl>
          <p className="notice">
            El elemento {gone === a ? 'A' : 'B'} («{gone.title}») sale de tu biblioteca, y sus
            listas y sagas pasan al elemento {gone === a ? 'B' : 'A'}.
          </p>
          {failed && (
            <p className="field-error" role="alert">
              No pudimos fusionar. No se cambió nada; intenta de nuevo.
            </p>
          )}
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-primary"
              autoFocus
              disabled={saving}
              onClick={() => void confirm()}
            >
              Confirmar fusión
            </button>
            <button
              type="button"
              className="btn"
              disabled={saving}
              onClick={() => {
                setConfirming(false);
              }}
            >
              Volver a elegir
            </button>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <Link to="/biblioteca" className="back-link">
        Volver a Biblioteca
      </Link>
      <h1 className="page-title">Fusionar</h1>
      <p className="muted">Elige qué valor se queda en cada campo. Todavía no se cambia nada.</p>

      <form
        className="merge-form"
        onSubmit={(e) => {
          e.preventDefault();
          setConfirming(true);
        }}
      >
        <fieldset className="card merge-group">
          <legend className="section-title">Elemento que se conserva</legend>
          <div className="merge-options">
            {(['a', 'b'] as const).map((side) => (
              <Choice
                key={side}
                name="keep"
                value={side}
                checked={choice.keep === side}
                source={`Elemento ${side.toUpperCase()}`}
                onChange={() => {
                  setChoice({ ...choice, keep: side });
                }}
              >
                <strong>{from[side].title}</strong>
                <span className="muted">{describeItem(from[side])}</span>
              </Choice>
            ))}
          </div>
        </fieldset>

        {MERGE_FIELDS.map(({ id, label }) => (
          <fieldset key={id} className="card merge-group">
            <legend className="section-title">{label}</legend>
            <div className="merge-options">
              {(['a', 'b'] as const).map((side) => (
                <Choice
                  key={side}
                  name={id}
                  value={side}
                  checked={choice.fields[id] === side}
                  source={`Elemento ${side.toUpperCase()}`}
                  onChange={() => {
                    setField(id, side);
                  }}
                >
                  {show(SHOW[id](from[side]))}
                </Choice>
              ))}
            </div>
          </fieldset>
        ))}

        <fieldset className="card merge-group">
          <legend className="section-title">Etiquetas</legend>
          <div className="merge-options">
            {(['a', 'b', 'both'] as const).map((side) => (
              <Choice
                key={side}
                name="tags"
                value={side}
                checked={choice.tags === side}
                source={side === 'both' ? 'Unir las dos' : `Elemento ${side.toUpperCase()}`}
                onChange={() => {
                  setChoice({ ...choice, tags: side });
                }}
              >
                {show(
                  tagsText(
                    side === 'both' ? [...new Set([...a.tags, ...b.tags])] : from[side].tags,
                  ),
                )}
              </Choice>
            ))}
          </div>
        </fieldset>

        <p className="notice">
          Las claves externas de los dos se unen, y las listas y sagas del que sale pasan al que se
          conserva.
        </p>
        <div className="row-actions">
          <button type="submit" className="btn btn-primary">
            Revisar fusión
          </button>
          <Link to="/biblioteca" className="btn">
            Cancelar
          </Link>
        </div>
      </form>
    </>
  );
}
