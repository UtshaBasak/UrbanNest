import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import User from '../models/User.js';
import { PASSWORD, createUser, makePassword, signedIn, visitor } from './helpers/app.js';

const ADDRESS = 'nadia@example.com';
const CALLBACK = '/api/auth/google/callback';
const JOIN = { name: 'Nadia Islam', phone: '+8801712345678', role: 'owner' };
const confirmed = { emailConfirmedAt: new Date() };

// Google, played by this: what it says about the person, and what it was asked
let profile;
let asked;
let googleStatus;
beforeEach(() => {
  vi.stubEnv('GOOGLE_CLIENT_ID', 'client-1');
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'not-a-real-one');
  profile = { sub: '1001', email: ADDRESS, email_verified: true, name: 'Nadia Islam' };
  asked = [];
  googleStatus = 200;
  vi.stubGlobal('fetch', async (url, options) => {
    asked.push({ url, ...options });
    const body = url.includes('token') ? { access_token: 'access-1' } : profile;
    return new Response(JSON.stringify(body), { status: googleStatus });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const leave = async (browser) => {
  const { headers } = await browser.get('/api/auth/google').expect(303);
  return new URL(headers.location);
};
// The whole trip to Google and back. Returns where the browser ends up.
const viaGoogle = async (browser) => {
  const state = (await leave(browser)).searchParams.get('state');
  const { headers } = await browser.get(`${CALLBACK}?state=${state}&code=code-1`).expect(303);
  return headers.location;
};
const whoIs = async (browser) => (await browser.get('/api/auth/session')).body.data.user;
const logIn = async (password, status) =>
  (await visitor()).post('/api/auth/login', { email: ADDRESS, password }).expect(status);

describe('the trip to Google', () => {
  it('is offered only when it is set up', async () => {
    const browser = await visitor();
    const isOffered = async () => (await browser.get('/api/auth/options')).body.data.google;
    expect(await isOffered()).toBe(true);
    vi.stubEnv('GOOGLE_CLIENT_SECRET', '');
    expect(await isOffered()).toBe(false);
    const { headers } = await browser.get('/api/auth/google').expect(303);
    expect(headers.location).toBe('/login#google=off');
  });

  it('asks for the name and address only, and proves itself with the code', async () => {
    const browser = await visitor();
    const address = await leave(browser);
    expect(address.origin).toBe('https://accounts.google.com');
    const params = Object.fromEntries(address.searchParams);
    expect(params).toMatchObject({
      client_id: 'client-1',
      scope: 'openid email profile',
      code_challenge_method: 'S256',
      redirect_uri: 'http://localhost:5173/api/auth/google/callback',
    });
    await browser.get(`${CALLBACK}?state=${params.state}&code=code-1`).expect(303);
    expect(Object.fromEntries(asked[0].body)).toMatchObject({ code: 'code-1' });
    expect(asked[0].body.get('code_verifier')).toHaveLength(43);
    expect(asked[1].headers.Authorization).toBe('Bearer access-1');
  });

  it('comes back to the public address of a live site', async () => {
    vi.stubEnv('SITE_URL', 'https://nest.example');
    const redirect = async () => (await leave(await visitor())).searchParams.get('redirect_uri');
    // On a developer's computer SITE_URL may name the live site
    expect(await redirect()).toContain('http://localhost:5173/');
    vi.stubEnv('NODE_ENV', 'production');
    const { googleAuthUrl } = await import('../config/google.js');
    const address = new URL(googleAuthUrl({ state: 'a', verifier: 'b' }));
    expect(address.searchParams.get('redirect_uri')).toBe(`https://nest.example${CALLBACK}`);
  });

  it('must begin and end in the same browser', async () => {
    const [browser, other] = [await visitor(), await visitor()];
    const state = (await leave(browser)).searchParams.get('state');
    const back = async (from, query) =>
      (await from.get(`${CALLBACK}?${query}`).expect(303)).headers.location;
    expect(await back(other, `state=${state}&code=code-1`)).toBe('/login#google=expired');
    expect(await back(browser, 'state=wrong&code=code-1')).toBe('/login#google=expired');
    // That trip is over now, even with the right state
    expect(await back(browser, `state=${state}&code=code-1`)).toBe('/login#google=expired');
    expect(asked).toHaveLength(0);
  });

  it('explains a refusal, an answer that makes no sense, and an unconfirmed address', async () => {
    const browser = await visitor();
    const state = (await leave(browser)).searchParams.get('state');
    const { headers } = await browser.get(`${CALLBACK}?state=${state}&error=access_denied`);
    expect(headers.location).toBe('/login#google=cancelled');
    googleStatus = 400;
    expect(await viaGoogle(browser)).toBe('/login#google=failed');
    googleStatus = 200;
    profile.email_verified = false;
    expect(await viaGoogle(browser)).toBe('/login#google=unverified');
    expect(await whoIs(browser)).toBeNull();
  });
});

describe('someone new', () => {
  it('gives a phone number and a role, and has a confirmed account', async () => {
    const browser = await visitor();
    expect(await viaGoogle(browser)).toBe('/register/google');
    expect(await User.countDocuments()).toBe(0);
    const { body } = await browser.get('/api/auth/google/new').expect(200);
    expect(body.data).toEqual({ name: 'Nadia Islam', email: ADDRESS });

    await browser.post('/api/auth/google/new', { ...JOIN, phone: 'none' }).expect(400);
    // The address and the Google account come from Google, never from the form
    const sent = { ...JOIN, email: 'boss@example.com', googleId: '9', emailConfirmedAt: null };
    await browser.post('/api/auth/google/new', sent).expect(201);
    const account = await whoIs(browser);
    expect(account).toMatchObject({
      name: 'Nadia Islam',
      email: ADDRESS,
      role: 'owner',
      emailConfirmed: true,
      passwordSet: false,
    });
    expect(JSON.stringify(account)).not.toContain('1001');

    const again = await visitor();
    expect(await viaGoogle(again)).toBe('/login#google=done');
    expect((await whoIs(again)).id).toBe(account.id);
  });

  it('cannot choose to be administrator', async () => {
    const browser = await visitor();
    await viaGoogle(browser);
    await browser.post('/api/auth/google/new', { ...JOIN, role: 'admin' }).expect(400);
    expect(await User.countDocuments()).toBe(0);
  });

  it('needs an answer from Google that nobody changed', async () => {
    const browser = await visitor();
    await browser.post('/api/auth/google/new', JOIN).expect(400);
    // The sign-in cookie is signed with the same secret, and is still not such an answer
    const session = jwt.sign({ email: ADDRESS, googleId: '1' }, process.env.JWT_SECRET);
    browser.agent.jar.setCookie(`googleJoin=${session}; Path=/api/auth/google`, '127.0.0.1');
    await browser.post('/api/auth/google/new', JOIN).expect(400);
    expect(await User.countDocuments()).toBe(0);
  });

  it('is told when the address was taken in the meantime', async () => {
    const browser = await visitor();
    await viaGoogle(browser);
    await createUser('tenant', { email: ADDRESS });
    await browser.post('/api/auth/google/new', JOIN).expect(409);
    expect(await whoIs(browser)).toBeNull();
  });

  it('can choose a first password without an old one', async () => {
    const browser = await visitor();
    await viaGoogle(browser);
    await browser.post('/api/auth/google/new', JOIN).expect(201);
    const newPassword = makePassword();
    await browser.put('/api/auth/password', { newPassword }).expect(200);
    expect((await whoIs(browser)).passwordSet).toBe(true);
    await logIn(newPassword, 200);
    // From now on the old one is needed
    await browser.put('/api/auth/password', { newPassword: makePassword() }).expect(400);
  });
});

describe('someone who has an account', () => {
  it('keeps the password when the address was confirmed', async () => {
    const user = await createUser('tenant', { email: ADDRESS, ...confirmed });
    const browser = await visitor();
    expect(await viaGoogle(browser)).toBe('/login#google=done');
    expect((await whoIs(browser)).id).toBe(String(user._id));
    await logIn(PASSWORD, 200);
  });

  it('is found by the Google account after its address changed there', async () => {
    const user = await createUser('tenant', { email: ADDRESS, googleId: '1001', ...confirmed });
    profile.email = 'new-address@example.com';
    const browser = await visitor();
    expect(await viaGoogle(browser)).toBe('/login#google=done');
    expect(await whoIs(browser)).toMatchObject({ id: String(user._id), email: ADDRESS });
  });

  it('shuts out a stranger who joined with an address that is not theirs', async () => {
    vi.stubEnv('ADMIN_EMAILS', ADDRESS);
    const stranger = await signedIn('tenant', { email: ADDRESS });
    vi.useFakeTimers({ now: Date.now() + 3000, toFake: ['Date'] });
    try {
      const browser = await visitor();
      expect(await viaGoogle(browser)).toBe('/login#google=new-password');
      expect(await whoIs(browser)).toMatchObject({ role: 'admin', passwordSet: false });
      expect(await whoIs(stranger)).toBeNull();
      await logIn(PASSWORD, 401);
    } finally {
      vi.useRealTimers();
    }
  });

  it('cannot get in when it was switched off, and is not changed', async () => {
    await createUser('tenant', { email: ADDRESS, isActive: false });
    const browser = await visitor();
    expect(await viaGoogle(browser)).toBe('/login#google=inactive');
    expect(await whoIs(browser)).toBeNull();
    expect((await User.findOne({ email: ADDRESS })).googleId).toBeUndefined();
  });

  it('is not opened by another Google account with the same address', async () => {
    await createUser('tenant', { email: ADDRESS, googleId: '7', ...confirmed });
    const browser = await visitor();
    expect(await viaGoogle(browser)).toBe('/login#google=other');
    expect(await whoIs(browser)).toBeNull();
  });
});
