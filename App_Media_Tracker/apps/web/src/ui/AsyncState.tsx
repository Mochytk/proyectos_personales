import { useState } from 'react';
import { LOADING_TIMEOUT_MS, useLoadingTimeout } from './useLoadingTimeout';

interface Props {
  status: 'loading' | 'error';
  onRetry: () => void;
  timeoutMs?: number;
}

// What to show instead of content while it loads, takes too long (10 s) or fails.
export function AsyncState({ status, onRetry, timeoutMs = LOADING_TIMEOUT_MS }: Props) {
  const [attempt, setAttempt] = useState(0);
  const timedOut = useLoadingTimeout(status === 'loading', timeoutMs, attempt);

  if (status === 'error' || timedOut) {
    return (
      <div className="problem" role="alert">
        <p>{status === 'error' ? 'No pudimos cargar esto.' : 'Está tardando más de lo normal.'}</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setAttempt((n) => n + 1);
            onRetry();
          }}
        >
          Reintentar
        </button>
      </div>
    );
  }
  return (
    <p className="muted" role="status">
      Cargando…
    </p>
  );
}
