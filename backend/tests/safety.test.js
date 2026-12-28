import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mailer } from '../config/mailer.js';
import AccountSafety from '../models/AccountSafety.js';
import Notification from '../models/Notification.js';
import SignInCode from '../models/SignInCode.js';
import User from '../models/User.js';
import WrongPassword from '../models/WrongPassword.js';
import { describeBrowser } from '../utils/signInSafety.js';
import { countTry } from '../utils/wrongPasswords.js';
import {
  PASSWORD,
  app,
  createBooking,
  createProperty,
  createUser,
  makePassword,
  signedIn,
  visitor,
} from './helpers/app.js';

let send;
beforeEach(() => {
  vi.stubEnv('SMTP_USER', 'site@example.com');
  vi.stubEnv('SMTP_PASS', 'not-a-real-one');
  send = vi.spyOn(mailer, 'send').mockResolvedValue();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const confirmed = { emailConfirmedAt: new Date() };
const logIn = (browser, user, password = PASSWORD) =>
  browser.post('/api/auth/login', { email: user.email, password });
const isIn = async (browser) => Boolean((await browser.get('/api/auth/session')).body.data.user);
const newsOf = (user, type) => Notification.countDocuments({ user: user._id, type });
const lastCode = () => /\b(\d{6})\b/.exec(send.mock.calls.at(-1)[0].subject)[1];
const other = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

describe('wrong passwords', () => {
  it('pause an address after five, also one without an account', async () => {
    const user = await createUser();
    for (const { email } of [user, { email: 'nobody@example.com' }]) {
      const browser = await visitor();
      for (let i = 0; i < 5; i += 1) await logIn(browser, { email }, 'wrong-1').expect(401);
      const { body } = await logIn(browser, { email }).expect(429);
      expect(body.message).toMatch(/^Too many wrong passwords/);
    }
    expect(JSON.stringify(await WrongPassword.find().lean())).not.toContain('example.com');
  });

  it('cannot slip through many at once', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, () => countTry('many@example.com'))
    );
    expect(results.filter(({ status }) => status === 'fulfilled').length).toBeLessThanOrEqual(5);
  });

  it('are forgotten after a right one, and after fifteen minutes', async () => {
    const user = await createUser();
    const browser = await visitor();
    for (let round = 0; round < 2; round += 1) {
      for (let i = 0; i < 4; i += 1) await logIn(browser, user, 'wrong-1').expect(401);
      await logIn(browser, user).expect(200);
    }
    for (let i = 0; i < 5; i += 1) await countTry('late@example.com');
    await expect(countTry('late@example.com')).rejects.toThrow('Too many');
    await countTry('late@example.com', Date.now() + 16 * 60_000);
    expect(await WrongPassword.countDocuments({ count: 1 })).toBe(1);
  });

  it('of a stranger do not keep out the person, in their own browser', async () => {
    const member = await signedIn('tenant');
    const stranger = await visitor();
    for (let i = 0; i < 5; i += 1) await logIn(stranger, member.user, 'wrong-1').expect(401);
    await logIn(stranger, member.user).expect(429);
    await logIn(member, member.user).expect(200);
    expect([await isIn(stranger), await isIn(member)]).toEqual([false, true]);
  });
});

describe('a new browser', () => {
  it('is reported, except the first of an account', async () => {
    const user = await createUser('tenant', confirmed);
    const home = await visitor();
    await logIn(home, user).expect(200);
    await logIn(home, user).expect(200);
    expect(await newsOf(user, 'new_browser')).toBe(0);
    await logIn(await visitor(), user).expect(200);
    expect(await newsOf(user, 'new_browser')).toBe(1);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const { browsers } = await AccountSafety.findOne({ user: user._id }).lean();
    expect(browsers).toHaveLength(2);
  });

  it('is described in a few words', () => {
    const chrome =
      'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/150.0 Mobile Safari/537.36';
    expect(describeBrowser(chrome)).toBe('Chrome, Android');
    expect(describeBrowser(`${chrome} Edg/150.0`)).toBe('Edge, Android');
    expect(describeBrowser('curl/8')).toBe('?');
  });
});

describe('signing in with a code', () => {
  const withTwoStep = async (role) => {
    const member = await signedIn(role, confirmed);
    await member.put('/api/auth/two-step', { on: true, password: PASSWORD }).expect(200);
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    send.mockClear();
    return member;
  };

  it('needs a confirmed address and the password to be turned on or off', async () => {
    const unsure = await signedIn('tenant');
    await unsure.put('/api/auth/two-step', { on: true, password: PASSWORD }).expect(400);
    const member = await signedIn('tenant', confirmed);
    await member.put('/api/auth/two-step', { on: true, password: 'wrong-1' }).expect(400);
    await member.put('/api/auth/two-step', { on: true }).expect(400);
    expect((await member.get('/api/auth/safety')).body.data).toEqual({
      twoStep: false,
      canTurnOn: true,
    });
    await member.put('/api/auth/two-step', { on: true, password: PASSWORD }).expect(200);
    expect((await member.get('/api/auth/safety')).body.data.twoStep).toBe(true);
    await member.put('/api/auth/two-step', { on: false, password: PASSWORD }).expect(200);
    await logIn(await visitor(), member.user).expect(200);
  });

  it('gives nothing away before the code, and takes each code once', async () => {
    const { user } = await withTwoStep();
    const browser = await visitor();
    const { body } = await logIn(browser, user).expect(200);
    expect(body.data).toEqual({ needsCode: true });
    expect(await isIn(browser)).toBe(false);
    const code = lastCode();
    expect(JSON.stringify(await SignInCode.find().lean())).not.toContain(code);

    // The code alone, without the password in this browser, is worth nothing
    await (await visitor()).post('/api/auth/login/code', { code }).expect(400);
    await browser.post('/api/auth/login/code', { code: other(code) }).expect(400);
    await browser.post('/api/auth/login/code', { code: { $ne: '' } }).expect(400);
    const bangla = code.replace(/\d/g, (digit) => String.fromCharCode(0x09e6 + Number(digit)));
    const done = await browser
      .post('/api/auth/login/code', { code: `${bangla.slice(0, 3)} ${bangla.slice(3)}` })
      .expect(200);
    expect(done.body.data.user.email).toBe(user.email);
    expect(await isIn(browser)).toBe(true);
    await browser.post('/api/auth/login/code', { code }).expect(400);
  });

  it('ends after five wrong codes', async () => {
    const { user } = await withTwoStep();
    const browser = await visitor();
    await logIn(browser, user).expect(200);
    const code = lastCode();
    for (let i = 0; i < 5; i += 1) {
      await browser.post('/api/auth/login/code', { code: other(code) }).expect(400);
    }
    await browser.post('/api/auth/login/code', { code }).expect(400);
    expect(await isIn(browser)).toBe(false);
  });

  it('sends no second code within a minute, and says when it cannot send one', async () => {
    const { user } = await withTwoStep();
    const browser = await visitor();
    await logIn(browser, user).expect(200);
    await browser.post('/api/auth/login/code/again').expect(200);
    expect(send).toHaveBeenCalledTimes(1);
    await SignInCode.updateOne({}, { sentAt: new Date(Date.now() - 61_000) });
    await browser.post('/api/auth/login/code/again').expect(200);
    expect(send).toHaveBeenCalledTimes(2);

    await SignInCode.deleteMany({});
    send.mockRejectedValueOnce(new Error('No connection'));
    await logIn(browser, user).expect(503);
    expect(await SignInCode.countDocuments()).toBe(0);
    await logIn(browser, user).expect(200);
  });

  it('makes nobody administrator before the code', async () => {
    const { user } = await withTwoStep();
    vi.stubEnv('ADMIN_EMAILS', user.email);
    const browser = await visitor();
    await logIn(browser, user).expect(200);
    expect((await User.findById(user._id)).role).toBe('tenant');
    await browser.post('/api/auth/login/code', { code: lastCode() }).expect(200);
    expect((await User.findById(user._id)).role).toBe('admin');
  });

  it('is asked for after Google too', async () => {
    const { user } = await withTwoStep();
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client-1');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'not-a-real-one');
    vi.stubGlobal('fetch', async (url) =>
      Response.json(
        url.includes('token')
          ? { access_token: 'a' }
          : { sub: '1001', email: user.email, email_verified: true, name: 'Nadia' }
      )
    );
    const browser = await visitor();
    const start = await browser.get('/api/auth/google');
    const state = new URL(start.headers.location).searchParams.get('state');
    const { headers } = await browser.get(`/api/auth/google/callback?state=${state}&code=c`);
    expect(headers.location).toBe('/login#google=code');
    expect(await isIn(browser)).toBe(false);
    await browser.post('/api/auth/login/code', { code: lastCode() }).expect(200);
    expect(await isIn(browser)).toBe(true);
  });
});

describe('what one account can cause', () => {
  it('is six codes an hour, even when each is used', async () => {
    const member = await signedIn('tenant', confirmed);
    await member.put('/api/auth/two-step', { on: true, password: PASSWORD }).expect(200);
    await member.put('/api/auth/two-step', { on: true, password: PASSWORD }).expect(200);
    expect(await newsOf(member.user, 'two_step_on')).toBe(1);
    const browser = await visitor();
    for (let i = 0; i < 6; i += 1) {
      await logIn(browser, member.user).expect(200);
      await browser.post('/api/auth/login/code', { code: lastCode() }).expect(200);
    }
    await logIn(browser, member.user).expect(429);
    await AccountSafety.updateOne({}, { 'codes.since': new Date(Date.now() - 61 * 60_000) });
    await logIn(browser, member.user).expect(200);
  });

  it('is a new code at once when the last one is used up', async () => {
    const member = await signedIn('tenant', confirmed);
    await member.put('/api/auth/two-step', { on: true, password: PASSWORD }).expect(200);
    const browser = await visitor();
    await logIn(browser, member.user).expect(200);
    const first = lastCode();
    for (let i = 0; i < 5; i += 1) {
      await browser.post('/api/auth/login/code', { code: other(first) }).expect(400);
    }
    await logIn(browser, member.user).expect(200);
    await browser.post('/api/auth/login/code', { code: lastCode() }).expect(200);
    expect(await isIn(browser)).toBe(true);
  });

  it('is three alerts an hour about new browsers', async () => {
    const user = await createUser('tenant', confirmed);
    for (let i = 0; i < 6; i += 1) await logIn(await visitor(), user).expect(200);
    expect(await newsOf(user, 'new_browser')).toBe(3);
  });
});

describe('the note between the two steps', () => {
  it('is no sign-in, and ends with a new password', async () => {
    const member = await signedIn('tenant', confirmed);
    await member.put('/api/auth/two-step', { on: true, password: PASSWORD }).expect(200);
    const browser = await visitor();
    const { headers } = await logIn(browser, member.user).expect(200);
    const note = /secondStep=([^;]+)/.exec(headers['set-cookie'].join())[1];
    const { body } = await request(app).get('/api/auth/session').set('Cookie', `token=${note}`);
    expect(body.data.user).toBeNull();
    const code = lastCode();
    await User.updateOne(
      { _id: member.user._id },
      { passwordChangedAt: new Date(Date.now() + 5000) }
    );
    await browser.post('/api/auth/login/code', { code }).expect(400);
  });
});

describe('leaked passwords', () => {
  const leaks = (answer) => {
    vi.stubEnv('PASSWORD_BREACH_CHECK', 'on');
    const asked = [];
    vi.stubGlobal('fetch', async (url) => {
      asked.push(url);
      return answer();
    });
    return asked;
  };
  const join = async () =>
    (await visitor()).post('/api/auth/register', {
      name: 'Nadia Islam',
      email: 'nadia@example.com',
      phone: '+8801712345678',
      password: 'password1',
    });
  // SHA-1 of "password1", without its first five letters
  const REST = '214943DAAD1D64C102FAEC29DE4AFE9DA3D';

  it('are refused, and only five letters of a hash leave the server', async () => {
    const asked = leaks(() => new Response(`0000:4\r\n${REST}:2427158\r\n`));
    const { status, body } = await join();
    expect(status).toBe(400);
    expect(body.errors[0].path).toBe('password');
    expect(asked).toEqual(['https://api.pwnedpasswords.com/range/E38AD']);
  });

  it.each([
    ['padding', () => new Response(`${REST}:0\r\n`)],
    ['an outage', () => new Response('', { status: 503 })],
  ])('do not stop anyone on %s', async (_what, answer) => {
    leaks(answer);
    expect((await join()).status).toBe(201);
  });
});

describe('other devices', () => {
  it('can be signed out, and this one stays', async () => {
    const here = await signedIn('tenant');
    const there = await visitor();
    await logIn(there, here.user).expect(200);
    // Sign-ins are dated in whole seconds
    await new Promise((resolve) => setTimeout(resolve, 2100));
    await here.post('/api/auth/sign-out-others').expect(200);
    expect(await isIn(there)).toBe(false);
    expect(await isIn(here)).toBe(true);
    const { body } = await here.get('/api/auth/me');
    expect(JSON.stringify(body)).not.toMatch(/signedOutAt|browsers/);
  });

  it('are told about a new password', async () => {
    const member = await signedIn('tenant', confirmed);
    const newPassword = makePassword();
    await member.put('/api/auth/password', { currentPassword: PASSWORD, newPassword }).expect(200);
    expect(await newsOf(member.user, 'password_changed')).toBe(1);
  });
});

describe('after signing out the others', () => {
  it('the next sign-in from elsewhere is news, also for a member from before browsers were known', async () => {
    const member = await signedIn('tenant', confirmed);
    const thief = await visitor();
    await logIn(thief, member.user).expect(200);
    await Promise.all([AccountSafety.deleteMany({}), Notification.deleteMany({})]);
    await member.post('/api/auth/sign-out-others').expect(200);
    await logIn(member, member.user).expect(200);
    expect(await newsOf(member.user, 'new_browser')).toBe(0);
    await logIn(thief, member.user).expect(200);
    expect(await newsOf(member.user, 'new_browser')).toBe(1);
  });
});

describe('a copy of your data', () => {
  it('holds what you did, and nobody else’s contact details', async () => {
    const owner = await signedIn('owner');
    const tenant = await signedIn('tenant');
    const property = await createProperty(owner.user);
    const { _id } = await createBooking(tenant.user, property, { message: 'We are three.' });
    await tenant.post(`/api/messages/${_id}`, { text: 'Hello from me' }).expect(201);
    await owner.post(`/api/messages/${_id}`, { text: 'Hello from the owner' }).expect(201);
    const { text, headers } = await tenant.get('/api/auth/me/export').expect(200);
    expect(headers['content-disposition']).toMatch(/attachment; filename="?urbannest-.+\.json/);
    const data = JSON.parse(text);
    expect(data.account.email).toBe(tenant.user.email);
    expect(data.bookings[0]).toMatchObject({ as: 'tenant', message: 'We are three.' });
    expect(data.messagesYouSent.map((message) => message.text)).toEqual(['Hello from me']);
    for (const secret of [owner.user.email, 'from the owner', '$2', 'password', 'data:image']) {
      expect(text).not.toContain(secret);
    }
    const mine = JSON.parse((await owner.get('/api/auth/me/export')).text);
    expect(mine.listings[0].title).toBe('Bright flat');
    expect(mine.bookings[0].message).toBeUndefined();
    await (await visitor()).get('/api/auth/me/export').expect(401);
  });
});
