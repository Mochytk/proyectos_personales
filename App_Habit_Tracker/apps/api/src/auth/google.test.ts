import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { createTestDatabase, type TestDatabase } from '../test/db';
import { cookies, request, testEnv } from '../test/app';

const PASSWORD = 'correct horse battery';
const GOOGLE = { GOOGLE_CLIENT_ID: 'test-client-id', GOOGLE_CLIENT_SECRET: 'test-client-secret' };

let database: TestDatabase;
let client: pg.Client;
let ipCounter = 0;

beforeAll(async () => {
  database = await createTestDatabase();
  client = new pg.Client({ connectionString: database.url });
  await client.connect();
});

afterAll(async () => {
  await client.end();
  await database.drop();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function nextIp(): string {
  ipCounter += 1;
  return `198.51.100.${String(ipCounter)}`;
}

function env(google = true) {
  return testEnv(database.url, google ? GOOGLE : {});
}

// An unsigned ID token: the code exchange happens server to server over TLS, so Better
// Auth reads the token it gets back without checking a signature.
function idToken(claims: Record<string, unknown>): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'none' })}.${part(claims)}.`;
}

// Google's token endpoint answers the code exchange with this person's ID token.
function googleAnswersAs(person: { sub: string; email: string }) {
  const real = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.startsWith('https://oauth2.googleapis.com/token')) {
      return Promise.resolve(
        Response.json({
          access_token: 'test-access-token',
          token_type: 'Bearer',
          expires_in: 3600,
          id_token: idToken({ ...person, email_verified: true, name: 'Prueba' }),
        }),
      );
    }
    return real(input, init);
  });
}

async function signUp(email: string) {
  const response = await request(createApp(), env(), '/api/auth/sign-up/email', {
    method: 'POST',
    ip: nextIp(),
    json: { email, password: PASSWORD, name: 'Prueba' },
  });
  expect(response.status).toBe(200);
  return cookies(response);
}

// Starts the Google flow (signing in, or linking with a session) and comes back from
// Google with a code. Returns where the app sends the browser and the cookies it set.
async function throughGoogle(
  start: '/api/auth/sign-in/social' | '/api/auth/link-social',
  session?: string,
) {
  const ip = nextIp();
  const started = await request(createApp(), env(), start, {
    method: 'POST',
    ip,
    cookie: session,
    json: { provider: 'google', callbackURL: '/cuenta', errorCallbackURL: '/cuenta' },
  });
  expect(started.status).toBe(200);
  const { url } = await started.json<{ url: string }>();
  const state = new URL(url).searchParams.get('state') ?? '';
  const flowCookies = [session, cookies(started)].filter(Boolean).join('; ');
  const back = await request(
    createApp(),
    env(),
    `/api/auth/callback/google?code=test-code&state=${encodeURIComponent(state)}`,
    { ip, cookie: flowCookies },
  );
  return {
    location: back.headers.get('location') ?? '',
    sessionSet: back.headers
      .getSetCookie()
      .some((c) => c.includes('session_token=') && !c.includes('Max-Age=0')),
  };
}

async function countUsers(): Promise<number> {
  const result = await client.query<{ n: string }>('SELECT count(*) AS n FROM "user"');
  return Number(result.rows[0]?.n);
}

describe('Entrar con Google', () => {
  it('is off until the Google client is configured', async () => {
    const response = await request(createApp(), env(false), '/api/auth/sign-in/social', {
      method: 'POST',
      ip: nextIp(),
      json: { provider: 'google', callbackURL: '/cuenta' },
    });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it('sends the browser to Google with this app as the way back', async () => {
    const response = await request(createApp(), env(), '/api/auth/sign-in/social', {
      method: 'POST',
      ip: nextIp(),
      json: { provider: 'google', callbackURL: '/cuenta' },
    });
    const url = new URL((await response.json<{ url: string }>()).url);
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('client_id')).toBe('test-client-id');
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://localhost:8787/api/auth/callback/google',
    );
  });

  it('never creates an account', async () => {
    googleAnswersAs({ sub: 'google-stranger', email: 'stranger@example.com' });
    const before = await countUsers();
    const { location, sessionSet } = await throughGoogle('/api/auth/sign-in/social');
    expect(location).toContain('error=');
    expect(sessionSet).toBe(false);
    expect(await countUsers()).toBe(before);
  });

  it('does not take over an account just because the email matches', async () => {
    await signUp('owner-a@example.com');
    // Even with the email verified here, which Better Auth would otherwise accept as proof.
    await client.query('UPDATE "user" SET email_verified = true WHERE email = $1', [
      'owner-a@example.com',
    ]);
    googleAnswersAs({ sub: 'google-owner-a', email: 'owner-a@example.com' });
    const { location, sessionSet } = await throughGoogle('/api/auth/sign-in/social');
    expect(location).toContain('error=');
    expect(sessionSet).toBe(false);
  });

  it('signs in once linked from a signed-in session, even with another email', async () => {
    const session = await signUp('owner-b@example.com');
    googleAnswersAs({ sub: 'google-owner-b', email: 'owner.b@gmail.example' });

    const linked = await throughGoogle('/api/auth/link-social', session);
    expect(linked.location).not.toContain('error=');

    const signedIn = await throughGoogle('/api/auth/sign-in/social');
    expect(signedIn.location).not.toContain('error=');
    expect(signedIn.sessionSet).toBe(true);
  });
});
