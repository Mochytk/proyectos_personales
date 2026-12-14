import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeFetch, json } from '../test/fake-fetch';
import { renderRoute } from '../test/render';
import { leaveFor } from './leave-for';

vi.mock('./leave-for', () => ({ leaveFor: vi.fn() }));

const SIGNED_IN = { user: { email: 'tu@example.com' }, session: {} };
const GOOGLE_URL = 'https://accounts.google.com/o/oauth2/v2/auth?state=x';

beforeEach(() => {
  vi.mocked(leaveFor).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Entrar con Google', () => {
  it('sends the browser to Google and back to Cuenta', async () => {
    const { calls } = fakeFetch({
      'GET /api/auth/get-session': () => json(null),
      'POST /api/auth/sign-in/social': () => json({ url: GOOGLE_URL, redirect: true }),
    });
    const { user } = await renderRoute('/cuenta');
    await user.click(await screen.findByRole('button', { name: 'Entrar con Google' }));

    expect(calls.find((c) => c.key === 'POST /api/auth/sign-in/social')?.body).toEqual({
      provider: 'google',
      callbackURL: '/cuenta',
      errorCallbackURL: '/cuenta',
    });
    expect(leaveFor).toHaveBeenCalledWith(GOOGLE_URL);
  });

  it('says when Google is not set up yet', async () => {
    fakeFetch({
      'GET /api/auth/get-session': () => json(null),
      'POST /api/auth/sign-in/social': () =>
        json({ code: 'PROVIDER_NOT_FOUND', message: 'Provider not found' }, 404),
    });
    const { user } = await renderRoute('/cuenta');
    await user.click(await screen.findByRole('button', { name: 'Entrar con Google' }));

    expect(await screen.findByText('Entrar con Google todavía no está activado.')).toBeTruthy();
    expect(leaveFor).not.toHaveBeenCalled();
  });

  it('explains a Google account that is not linked, back from Google', async () => {
    fakeFetch({ 'GET /api/auth/get-session': () => json(null) });
    await renderRoute('/cuenta?error=signup_disabled');
    expect(
      await screen.findByText(
        'Esa cuenta de Google no está vinculada. Entra con tu correo y vincúlala aquí, en Cuenta.',
      ),
    ).toBeTruthy();
  });

  it('offers to link Google while signed in', async () => {
    const { calls } = fakeFetch({
      'GET /api/auth/get-session': () => json(SIGNED_IN),
      'GET /api/auth/list-accounts': () => json([{ providerId: 'credential' }]),
      'POST /api/auth/link-social': () => json({ url: GOOGLE_URL, redirect: true }),
    });
    const { user } = await renderRoute('/cuenta');
    await user.click(await screen.findByRole('button', { name: 'Vincular Google' }));

    expect(calls.find((c) => c.key === 'POST /api/auth/link-social')?.body).toEqual({
      provider: 'google',
      callbackURL: '/cuenta',
      errorCallbackURL: '/cuenta',
    });
    expect(leaveFor).toHaveBeenCalledWith(GOOGLE_URL);
  });

  it('says when Google is already linked', async () => {
    fakeFetch({
      'GET /api/auth/get-session': () => json(SIGNED_IN),
      'GET /api/auth/list-accounts': () =>
        json([{ providerId: 'credential' }, { providerId: 'google' }]),
    });
    await renderRoute('/cuenta');
    expect(await screen.findByText('Google vinculado: puedes entrar con Google.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Vincular Google' })).toBeNull();
  });
});
