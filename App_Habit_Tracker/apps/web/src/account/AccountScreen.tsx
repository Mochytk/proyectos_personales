import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import {
  AUTH_MESSAGES,
  changePassword,
  getSession,
  googleReturnError,
  hasGoogle,
  requestReset,
  revokeAllSessions,
  signIn,
  signOut,
  signUp,
  startGoogle,
  type AuthFailure,
  type AuthResult,
  type Session,
} from './auth-api';
import { useSearchParams } from 'react-router';
import { leaveFor } from './leave-for';
import { announceSessionChange } from './session-events';

type SessionState =
  | { status: 'loading' }
  | { status: 'error'; error: AuthFailure }
  | {
      status: 'ready';
      session: Session | null;
    };

// Runs one auth call at a time and keeps its error or success message.
function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const run = async (action: () => Promise<AuthResult>): Promise<boolean> => {
    if (pending) return false;
    setPending(true);
    setError(null);
    setDone(false);
    const result = await action();
    setPending(false);
    if (!result.ok) {
      setError(AUTH_MESSAGES[result.error]);
      return false;
    }
    setDone(true);
    return true;
  };
  const reset = () => {
    setError(null);
    setDone(false);
  };
  return { pending, error, done, run, reset };
}

function ErrorText({ message }: { message: string | null }) {
  return message === null ? null : (
    <p className="field-error" role="alert">
      {message}
    </p>
  );
}

// Leaves for Google's page, which sends the browser back to /cuenta (ADR 0005).
function GoogleButton({ intent, label }: { intent: 'sign-in' | 'link'; label: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await startGoogle(intent);
    if (result.ok) {
      leaveFor(result.data);
      return;
    }
    setPending(false);
    setError(AUTH_MESSAGES[result.error]);
  };

  return (
    <>
      <ErrorText message={error} />
      <div className="form-actions">
        <button type="button" className="button" disabled={pending} onClick={() => void go()}>
          {label}
        </button>
      </div>
    </>
  );
}

// Google signs in only to an account that linked it here, while signed in.
function GoogleLink() {
  const [linked, setLinked] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void hasGoogle().then((result) => {
      if (active && result.ok) setLinked(result.data);
    });
    return () => {
      active = false;
    };
  }, []);

  if (linked === null) return null;
  return (
    <section className="form" aria-labelledby="google-title">
      <h2 className="page-subtitle" id="google-title">
        Google
      </h2>
      {linked ? (
        <p>Google vinculado: puedes entrar con Google.</p>
      ) : (
        <>
          <p className="field-note">Vincúlalo para entrar con Google en tus otros dispositivos.</p>
          <GoogleButton intent="link" label="Vincular Google" />
        </>
      )}
    </section>
  );
}

type Mode = 'sign-in' | 'create' | 'forgot';

const MODE_TITLES: Record<Mode, string> = {
  'sign-in': 'Iniciar sesión',
  create: 'Crear cuenta',
  forgot: 'Recuperar la contraseña',
};

// One form at a time: signing in, creating the account (only while sign-up is open in
// Cloudflare) or asking for a reset link. The email carries over between them, and focus
// moves to it when the form changes.
function SignedOut({ onSignedIn }: { onSignedIn: () => void }) {
  const id = useId();
  const [mode, setMode] = useState<Mode>('sign-in');
  const [switched, setSwitched] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const emailField = useRef<HTMLInputElement>(null);
  const action = useAction();

  useEffect(() => {
    if (switched) emailField.current?.focus();
  }, [mode, switched]);

  const switchTo = (next: Mode) => {
    setMode(next);
    setSwitched(true);
    setPassword('');
    action.reset();
  };

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const address = email.trim();
    if (mode === 'forgot') {
      await action.run(() => requestReset(address));
      return;
    }
    const call = mode === 'create' ? signUp : signIn;
    if (await action.run(() => call(address, password))) {
      setPassword('');
      onSignedIn();
    }
  };

  const submitLabel =
    mode === 'sign-in' ? 'Iniciar sesión' : mode === 'create' ? 'Crear la cuenta' : 'Enviar enlace';

  return (
    <form className="form" aria-labelledby={`${id}-title`} onSubmit={(event) => void submit(event)}>
      <h2 className="page-subtitle" id={`${id}-title`}>
        {MODE_TITLES[mode]}
      </h2>
      <div className="field">
        <label htmlFor={`${id}-email`}>Correo</label>
        <input
          ref={emailField}
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
      </div>
      {mode === 'forgot' ? null : (
        <div className="field">
          <label htmlFor={`${id}-password`}>Contraseña</label>
          <input
            // A new element per mode, so the browser offers the right password.
            key={mode}
            id={`${id}-password`}
            name={mode === 'create' ? 'new-password' : 'password'}
            type="password"
            autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
            minLength={mode === 'create' ? 12 : undefined}
            required
            aria-describedby={mode === 'create' ? `${id}-password-help` : undefined}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
          {mode === 'create' ? (
            <p className="field-note" id={`${id}-password-help`}>
              Al menos 12 caracteres.
            </p>
          ) : null}
        </div>
      )}
      <ErrorText message={action.error} />
      {mode === 'forgot' && action.done ? (
        <p className="field-note" role="status">
          Si el correo tiene cuenta, te llegará un enlace que vence en 1 hora.
        </p>
      ) : null}
      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={action.pending}>
          {submitLabel}
        </button>
        {mode === 'sign-in' ? (
          <>
            <button
              type="button"
              className="button"
              onClick={() => {
                switchTo('forgot');
              }}
            >
              ¿Olvidaste tu contraseña?
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                switchTo('create');
              }}
            >
              Crear cuenta
            </button>
          </>
        ) : (
          <button
            type="button"
            className="button"
            onClick={() => {
              switchTo('sign-in');
            }}
          >
            {mode === 'create' ? 'Ya tengo cuenta' : 'Volver a iniciar sesión'}
          </button>
        )}
      </div>
      {mode === 'sign-in' ? <GoogleButton intent="sign-in" label="Entrar con Google" /> : null}
    </form>
  );
}

function ChangePasswordForm() {
  const id = useId();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const action = useAction();

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await action.run(() => changePassword(current, next))) {
      setCurrent('');
      setNext('');
    }
  };

  return (
    <form className="form" onSubmit={(event) => void submit(event)}>
      <h2 className="page-subtitle">Cambiar contraseña</h2>
      <div className="field">
        <label htmlFor={`${id}-current`}>Contraseña actual</label>
        <input
          id={`${id}-current`}
          name="current-password"
          type="password"
          autoComplete="current-password"
          required
          value={current}
          onChange={(event) => {
            setCurrent(event.target.value);
          }}
        />
      </div>
      <div className="field">
        <label htmlFor={`${id}-new`}>Contraseña nueva</label>
        <input
          id={`${id}-new`}
          name="new-password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
          aria-describedby={`${id}-new-help`}
          value={next}
          onChange={(event) => {
            setNext(event.target.value);
          }}
        />
        <p className="field-note" id={`${id}-new-help`}>
          Al menos 12 caracteres.
        </p>
      </div>
      <ErrorText message={action.error} />
      {action.done ? (
        <p className="field-note" role="status">
          Contraseña cambiada. Las otras sesiones se cerraron.
        </p>
      ) : null}
      <div className="form-actions">
        <button type="submit" className="button" disabled={action.pending}>
          Cambiar contraseña
        </button>
      </div>
    </form>
  );
}

function SignedIn({ session, onSignedOut }: { session: Session; onSignedOut: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const action = useAction();

  const leave = async (call: () => Promise<AuthResult>) => {
    if (await action.run(call)) onSignedOut();
  };

  return (
    <>
      <p>Sesión iniciada como {session.email}</p>
      <ErrorText message={action.error} />
      <div className="form-actions">
        <button
          type="button"
          className="button"
          disabled={action.pending}
          onClick={() => void leave(signOut)}
        >
          Cerrar sesión
        </button>
        {confirming ? null : (
          <button
            type="button"
            className="button"
            onClick={() => {
              setConfirming(true);
            }}
          >
            Cerrar sesión en todos los dispositivos
          </button>
        )}
      </div>
      {confirming ? (
        <div className="form" role="group" aria-label="Confirmar">
          <p>Se cerrará la sesión aquí y en tus otros dispositivos.</p>
          <div className="form-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={action.pending}
              onClick={() => void leave(revokeAllSessions)}
            >
              Sí, cerrar todas
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : null}
      <GoogleLink />
      <ChangePasswordForm />
    </>
  );
}

// The app works without an account; the account only syncs your devices.
export function AccountScreen() {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const [searchParams] = useSearchParams();
  const googleError = googleReturnError(searchParams.get('error'));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void getSession({ fresh: true }).then((result) => {
      if (!active) return;
      setState(
        result.ok
          ? { status: 'ready', session: result.data }
          : { status: 'error', error: result.error },
      );
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  const reload = () => {
    setAttempt((n) => n + 1);
  };

  const changed = () => {
    announceSessionChange();
    reload();
  };

  return (
    <>
      <h1 className="page-title">Cuenta</h1>
      <p className="page-subtitle">
        La app funciona sin cuenta. La cuenta sirve para sincronizar tus dispositivos.
      </p>
      <ErrorText message={googleError ? AUTH_MESSAGES[googleError] : null} />
      {state.status === 'loading' ? (
        <p className="async-loading" role="status">
          Cargando…
        </p>
      ) : state.status === 'error' ? (
        <div className="async-problem" role="alert">
          <p>{AUTH_MESSAGES[state.error]}</p>
          <button
            type="button"
            className="button"
            onClick={() => {
              setState({ status: 'loading' });
              reload();
            }}
          >
            Reintentar
          </button>
        </div>
      ) : state.session ? (
        <SignedIn session={state.session} onSignedOut={changed} />
      ) : (
        <SignedOut onSignedIn={changed} />
      )}
    </>
  );
}
