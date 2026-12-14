import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { betterAuth } from 'better-auth/minimal';
import type { Db } from '../db/client';
import * as schema from '../db/schema';
import type { EmailSender } from '../email/sender';

export type AuthEnv = Pick<
  Env,
  | 'BETTER_AUTH_SECRET'
  | 'AUTH_ALLOWED_HOSTS'
  | 'AUTH_SIGNUP_ENABLED'
  | 'GOOGLE_CLIENT_ID'
  | 'GOOGLE_CLIENT_SECRET'
>;

export interface AuthDeps {
  email: EmailSender;
  waitUntil: (promise: Promise<unknown>) => void;
}

const HOUR = 60 * 60;
const DAY = 24 * HOUR;
const RESET_LINK_HOURS = 1;

function resetEmailText(url: string): string {
  return [
    'Hola:',
    '',
    `Pediste restablecer tu contraseña de Constancia. Abre este enlace para elegir una nueva; vence en ${String(RESET_LINK_HOURS)} hora:`,
    '',
    url,
    '',
    'Si no lo pediste tú, ignora este correo: tu contraseña sigue igual.',
  ].join('\n');
}

// "Entrar con Google", only once both values are set (ADR 0005). Google never creates an
// account and never links one by email: it signs in only to an account that linked it
// while signed in. ID-token sign-in is off; the app only uses the redirect flow.
function googleProvider(env: AuthEnv) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return {};
  return {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      disableSignUp: true,
      disableIdTokenSignIn: true,
      prompt: 'select_account' as const,
    },
  };
}

function isLocalhost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

// Built per request: a Worker gets its env and database with each request (ADR 0005).
// `requestUrl` decides the cookie's Secure flag, which Better Auth would otherwise tie to
// NODE_ENV, unreliable in a Worker: Secure everywhere except plain-HTTP localhost.
export function createAuth(env: AuthEnv, db: Db, requestUrl: string, deps: AuthDeps) {
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: { allowedHosts: env.AUTH_ALLOWED_HOSTS.split(',').map((host) => host.trim()) },
    database: drizzleAdapter(db, { provider: 'pg', transaction: true, schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      disableSignUp: env.AUTH_SIGNUP_ENABLED !== 'true',
      resetPasswordTokenExpiresIn: RESET_LINK_HOURS * 60 * 60,
      // A reset closes every session, on every device.
      revokeSessionsOnPasswordReset: true,
      // Not awaited, as Better Auth advises: the response time must not reveal whether the
      // address has an account. waitUntil keeps the Worker alive until Brevo answers.
      sendResetPassword: ({ user, url }) => {
        deps.waitUntil(
          deps.email
            .send({
              to: user.email,
              subject: 'Restablecer tu contraseña de Constancia',
              text: resetEmailText(url),
            })
            .catch((error: unknown) => {
              console.error('Reset email failed', error instanceof Error ? error.message : '');
            }),
        );
        return Promise.resolve();
      },
    },
    socialProviders: googleProvider(env),
    account: {
      accountLinking: {
        enabled: true,
        disableImplicitLinking: true,
        // Linking needs a signed-in session, so the Google email may differ from the
        // account's.
        allowDifferentEmails: true,
      },
    },
    session: {
      // 30 days, renewed at most once a day while in use (ADR 0010).
      expiresIn: 30 * DAY,
      updateAge: DAY,
      // A signed copy of the session in a cookie, so /api/sync/version can answer without
      // waking Neon. Everything else checks Postgres (requireSession).
      cookieCache: { enabled: true, maxAge: HOUR },
    },
    // Kept in Postgres: a Worker's memory does not outlive the request. The default rules
    // allow 3 sign-in attempts per 10 s for each IP. get-session is left out: it guesses
    // nothing, and counting it would let anyone keep Neon awake with one GET every few
    // minutes (and wake it before every sync check).
    rateLimit: { enabled: true, storage: 'database', customRules: { '/get-session': false } },
    advanced: {
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
      useSecureCookies: !isLocalhost(new URL(requestUrl).hostname),
    },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;
