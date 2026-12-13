import { useRef, useState } from 'react';

// A delete that asks first. `what` completes "Eliminar …" in the labels; `onConfirm` may reject,
// and then the error shows instead of closing the question.
export function ConfirmDelete(props: {
  what: string;
  question: string;
  onConfirm: () => Promise<unknown>;
}) {
  const { what, question, onConfirm } = props;
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  if (!asking) {
    return (
      <button
        ref={opener}
        type="button"
        className="btn"
        onClick={() => {
          setAsking(true);
        }}
      >
        Eliminar {what}
      </button>
    );
  }
  return (
    <div className="problem" role="alertdialog" aria-label={`Eliminar ${what}`}>
      <p>{question}</p>
      {failed && <p className="field-error">No pudimos eliminar. Intenta de nuevo.</p>}
      <div className="row-actions">
        <button
          type="button"
          className="btn btn-primary"
          autoFocus
          onClick={() => {
            setFailed(false);
            onConfirm().catch(() => {
              setFailed(true);
            });
          }}
        >
          Sí, eliminar
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setAsking(false);
            // The opener is mounted again on the next render.
            queueMicrotask(() => opener.current?.focus());
          }}
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
