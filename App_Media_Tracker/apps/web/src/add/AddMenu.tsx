import { useRef } from 'react';
import { Link } from 'react-router';
import { MAIN_TYPES, OTHER_TYPES, TYPE_LABELS } from './mediaTypes';

// A native <dialog> opened with showModal() gives the focus trap, Escape and focus return for free.
// CSS makes it a bottom sheet on the phone and a menu beside the sidebar from 900 px.
export function AddMenu() {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <button
        type="button"
        className="add-btn"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span>Añadir</span>
      </button>
      <dialog
        ref={dialog}
        className="add-menu"
        aria-labelledby="add-menu-title"
        // A click on the backdrop lands on the dialog element itself.
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="add-menu-head">
          <h2 id="add-menu-title" className="section-title">
            ¿Qué quieres añadir?
          </h2>
          <button type="button" className="btn" onClick={close}>
            Cerrar
          </button>
        </div>
        <ul className="add-list add-list-main">
          {MAIN_TYPES.map((type) => (
            <li key={type}>
              <Link to={`/anadir/${type}`} onClick={close}>
                {TYPE_LABELS[type]}
              </Link>
            </li>
          ))}
        </ul>
        <ul className="add-list" aria-label="Otros tipos">
          {OTHER_TYPES.map((type) => (
            <li key={type}>
              <Link to={`/anadir/${type}`} onClick={close}>
                {TYPE_LABELS[type]}
              </Link>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
