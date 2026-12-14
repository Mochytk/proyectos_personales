// Calls Better Auth's endpoints with plain fetch, instead of its client, to keep the
// bundle small (phase 2 plan, task 9). Same origin, so the session cookie goes along.

const BASE = '/api/auth';
const TIMEOUT_MS = 15_000;

export type AuthFailure =
  | 'invalid_credentials'
  | 'too_many_requests'
  | 'expired_token'
  | 'signup_closed'
  | 'google_unavailable'
  | 'google_not_linked'
  | 'offline'
  | 'unknown';

export type AuthResult<T = undefined> = { ok: true; data: T } | { ok: false; error: AuthFailure };

export interface Session {
  email: string;
}

async function call(path: string, init: RequestInit = {}): Promise<Response | 'offline'> {
  try {
    return await fetch(`${BASE}${path}`, {
      ...init,
      credentials: 'same-origin',
      headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // No network, or no answer within 15 s.
    return 'offline';
  }
}

async function failure(response: Response | 'offline'): Promise<AuthFailure> {
  if (response === 'offline') return 'offline';
  if (response.status === 429) return 'too_many_requests';
  if (response.status === 401) return 'invalid_credentials';
  const body = (await response.json().catch(() => ({}))) as { code?: unknown };
  if (body.code === 'INVALID_TOKEN') return 'expired_token';
  if (body.code === 'EMAIL_PASSWORD_SIGN_UP_DISABLED') return 'signup_closed';
  if (body.code === 'PROVIDER_NOT_FOUND') return 'google_unavailable';
  if (body.code === 'INVALID_PASSWORD' || body.code === 'INVALID_EMAIL_OR_PASSWORD') {
    return 'invalid_credentials';
  }
  return 'unknown';
}

async function post(path: string, body: unknown): Promise<AuthResult> {
  const response = await call(path, { method: 'POST', body: JSON.stringify(body) });
  if (response !== 'offline' && response.ok) return { ok: true, data: undefined };
  return { ok: false, error: await failure(response) };
}

// null when nobody is signed in. By default it trusts the signed cookie cache, which
// never wakes Neon; `fresh` asks Postgres, so a session closed elsewhere shows as closed.
export async function getSession({ fresh = false } = {}): Promise<AuthResult<Session | null>> {
  const response = await call(fresh ? '/get-session?disableCookieCache=true' : '/get-session');
  if (response === 'offline' || !response.ok) return { ok: false, error: await failure(response) };
  const body = (await response.json().catch(() => undefined)) as
    { user?: { email?: unknown } } | null | undefined;
  if (body === undefined) return { ok: false, error: 'unknown' };
  const email = body?.user?.email;
  return { ok: true, data: typeof email === 'string' ? { email } : null };
}

// Only works while AUTH_SIGNUP_ENABLED is "true" (ADR 0005); Better Auth signs in on success.
export function signUp(email: string, password: string): Promise<AuthResult> {
  return post('/sign-up/email', { email, password, name: email.split('@')[0] ?? email });
}

export function signIn(email: string, password: string): Promise<AuthResult> {
  return post('/sign-in/email', { email, password });
}

export function signOut(): Promise<AuthResult> {
  return post('/sign-out', {});
}

// Every session of the account, this one included.
export async function revokeAllSessions(): Promise<AuthResult> {
  const revoked = await post('/revoke-sessions', {});
  // The server forgot every session, but this device still holds its cookies, cache
  // included; signing out clears them. Its own result does not matter.
  if (revoked.ok) await post('/sign-out', {});
  return revoked;
}

export function changePassword(currentPassword: string, newPassword: string): Promise<AuthResult> {
  return post('/change-password', { currentPassword, newPassword, revokeOtherSessions: true });
}

// The emailed link goes through the Worker, which checks the token and sends the browser
// on to /restablecer?token=… (or ?error=INVALID_TOKEN).
export function requestReset(email: string): Promise<AuthResult> {
  return post('/request-password-reset', { email, redirectTo: '/restablecer' });
}

export function resetPassword(token: string, newPassword: string): Promise<AuthResult> {
  return post('/reset-password', { token, newPassword });
}

// Asks the Worker where Google's sign-in page is: to sign in, or to link Google to the
// account while signed in. Either way Google sends the browser back to /cuenta.
export async function startGoogle(intent: 'sign-in' | 'link'): Promise<AuthResult<string>> {
  const response = await call(intent === 'link' ? '/link-social' : '/sign-in/social', {
    method: 'POST',
    body: JSON.stringify({
      provider: 'google',
      callbackURL: '/cuenta',
      errorCallbackURL: '/cuenta',
    }),
  });
  if (response === 'offline' || !response.ok) return { ok: false, error: await failure(response) };
  const body = (await response.json().catch(() => ({}))) as { url?: unknown };
  return typeof body.url === 'string'
    ? { ok: true, data: body.url }
    : { ok: false, error: 'unknown' };
}

// Whether this account can already sign in with Google.
export async function hasGoogle(): Promise<AuthResult<boolean>> {
  const response = await call('/list-accounts');
  if (response === 'offline' || !response.ok) return { ok: false, error: await failure(response) };
  const body = (await response.json().catch(() => undefined)) as unknown;
  if (!Array.isArray(body)) return { ok: false, error: 'unknown' };
  return {
    ok: true,
    data: body.some((account: { providerId?: unknown }) => account.providerId === 'google'),
  };
}

// Better Auth sends the browser back to /cuenta?error=… when the Google flow fails. Google
// never creates an account or links one by email, so both mean "link it first".
export function googleReturnError(error: string | null): AuthFailure | null {
  if (!error) return null;
  return error === 'signup_disabled' || error === 'account_not_linked'
    ? 'google_not_linked'
    : 'unknown';
}

export const AUTH_MESSAGES: Record<AuthFailure, string> = {
  invalid_credentials: 'El correo o la contraseña no coinciden.',
  too_many_requests: 'Demasiados intentos. Espera unos segundos.',
  expired_token: 'El enlace venció. Pide uno nuevo.',
  signup_closed: 'El registro está cerrado.',
  google_unavailable: 'Entrar con Google todavía no está activado.',
  google_not_linked:
    'Esa cuenta de Google no está vinculada. Entra con tu correo y vincúlala aquí, en Cuenta.',
  offline: 'Sin conexión. Inténtalo de nuevo cuando vuelva la señal.',
  unknown: 'No pudimos completar esto. Intenta de nuevo.',
};
