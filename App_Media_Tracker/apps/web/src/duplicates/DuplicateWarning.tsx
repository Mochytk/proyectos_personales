import type { DuplicateMatch } from '@media-tracker/shared';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { describeItem } from './describe';

// Shown by the add form before it saves, when the library already has something alike (ADR 0008).
// "Abrir el existente" is the main action and takes the focus; nothing blocks "Añadir igual".
export function DuplicateWarning(props: {
  matches: DuplicateMatch[];
  saving: boolean;
  onAddAnyway: () => void;
}) {
  const { matches, saving, onAddAnyway } = props;
  const many = matches.length > 1;
  const first = useRef<HTMLAnchorElement>(null);
  // React's autoFocus skips links.
  useEffect(() => {
    first.current?.focus();
  }, []);
  return (
    <section className="problem dup-warning" role="alert" aria-labelledby="dup-warning-title">
      <h2 id="dup-warning-title" className="section-title">
        Ya tienes algo parecido
      </h2>
      <ul className="dup-matches">
        {matches.map(({ item, level }, i) => (
          <li key={item.id}>
            <p>
              <strong>«{item.title}»</strong> ({describeItem(item)}).{' '}
              {level === 'strong' ? 'Es el mismo en el catálogo.' : '¿Es el mismo?'}
            </p>
            <Link
              className="btn btn-primary"
              to={`/biblioteca/${item.id}`}
              ref={i === 0 ? first : undefined}
              {...(many && { 'aria-label': `Abrir el existente: ${item.title}` })}
            >
              Abrir el existente
            </Link>
          </li>
        ))}
      </ul>
      <button type="button" className="btn" disabled={saving} onClick={onAddAnyway}>
        Añadir igual
      </button>
    </section>
  );
}
