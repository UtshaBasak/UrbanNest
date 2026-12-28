import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import User from '../models/User.js';
import { PASSWORD, createUser, visitor } from './helpers/app.js';

const JOIN = {
  name: 'Nadia Islam',
  email: 'nadia@example.com',
  password: PASSWORD,
  phone: '+8801712345678',
};
const REFUSED = 'The security check did not finish. Please try again.';

// Cloudflare, played by this: its answer, and what it was asked
let answer;
let asked;
beforeEach(() => {
  vi.stubEnv('TURNSTILE_SITE_KEY', 'site-1');
  vi.stubEnv('TURNSTILE_SECRET_KEY', 'not-a-real-one');
  answer = (token) =>
    token === 'good'
      ? { success: true }
      : { success: false, 'error-codes': ['timeout-or-duplicate'] };
  asked = [];
  vi.stubGlobal('fetch', async (url, { body }) => {
    asked.push({ url, ...Object.fromEntries(body) });
    return Response.json(answer(body.get('response')));
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const signIn = async (user, turnstileToken) =>
  (await visitor()).post('/api/auth/login', {
    email: user.email,
    password: PASSWORD,
    turnstileToken,
  });

describe('the bot check', () => {
  it('is off, and asks nobody, until both keys are set', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', '');
    const { body } = await (await visitor()).get('/api/auth/options');
    expect(body.data.turnstile).toBeNull();
    expect((await signIn(await createUser())).status).toBe(200);
    expect(asked).toEqual([]);
  });

  it('gives the browser the public key only', async () => {
    const { body } = await (await visitor()).get('/api/auth/options');
    expect(body.data.turnstile).toBe('site-1');
    expect(JSON.stringify(body)).not.toContain('not-a-real-one');
  });

  it.each([
    ['/api/auth/login', { email: JOIN.email, password: PASSWORD }],
    ['/api/auth/register', JOIN],
    ['/api/auth/forgot-password', { email: JOIN.email }],
  ])('guards %s', async (address, form) => {
    const browser = await visitor();
    for (const turnstileToken of [undefined, '', 7, { $ne: '' }, 'x'.repeat(2049), 'used']) {
      const { body } = await browser.post(address, { ...form, turnstileToken }).expect(400);
      expect(body.message).toBe(REFUSED);
    }
    // Only the one that could have been real was worth a question
    expect(asked).toHaveLength(1);
    expect(await User.countDocuments()).toBe(0);
  });

  it('lets people in with a good token', async () => {
    expect((await signIn(await createUser(), 'good')).status).toBe(200);
    await (
      await visitor()
    )
      .post('/api/auth/register', { ...JOIN, turnstileToken: 'good' })
      .expect(201);
    expect(asked[0]).toEqual({
      url: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      secret: 'not-a-real-one',
      response: 'good',
    });
  });

  it('does not waste the token on a form with a mistake', async () => {
    await (
      await visitor()
    )
      .post('/api/auth/register', { ...JOIN, email: 'nadia', turnstileToken: 'good' })
      .expect(400);
    expect(asked).toEqual([]);
  });

  it.each(['invalid-input-secret', 'internal-error'])('locks nobody out on %s', async (code) => {
    answer = () => ({ success: false, 'error-codes': [code] });
    expect((await signIn(await createUser(), 'good')).status).toBe(200);
  });

  it('locks nobody out when Cloudflare cannot be reached', async () => {
    const user = await createUser();
    vi.stubGlobal('fetch', () => Promise.reject(new Error('No connection')));
    expect((await signIn(user, 'good')).status).toBe(200);
    expect((await signIn(user)).status).toBe(400);
  });

  it('opens the content policy for Cloudflare only while it is on', async () => {
    const policy = async () => {
      const site = createApp({ clientDir: 'no-build-here' });
      return (await request(site).get('/health-check')).headers['content-security-policy'];
    };
    expect(await policy()).toContain("script-src 'self' https://challenges.cloudflare.com;");
    expect(await policy()).toContain('frame-src https://challenges.cloudflare.com;');
    vi.stubEnv('TURNSTILE_SITE_KEY', '');
    expect(await policy()).not.toContain('cloudflare');
  });
});
