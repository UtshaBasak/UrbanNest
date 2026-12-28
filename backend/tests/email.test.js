import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mailer } from '../config/mailer.js';
import AccountToken from '../models/AccountToken.js';
import User from '../models/User.js';
import { useToken } from '../utils/accountTokens.js';
import {
  PASSWORD,
  createProperty,
  createUser,
  daysFromNow,
  makePassword,
  signedIn,
  visitor,
} from './helpers/app.js';

let send;
beforeEach(() => {
  vi.stubEnv('SMTP_USER', 'site@example.com');
  vi.stubEnv('SMTP_PASS', 'not-a-real-one');
  vi.stubEnv('SITE_URL', 'https://nest.example');
  send = vi.spyOn(mailer, 'send').mockResolvedValue();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const sentTo = (address) => send.mock.calls.map(([mail]) => mail).filter((m) => m.to === address);
const secretIn = ({ text }) => /#([\w-]+)/.exec(text)[1];
const confirmed = { emailConfirmedAt: new Date() };

const joinAs = async (fields = {}) => {
  const browser = await visitor();
  const details = {
    name: 'Rina <b>Akter</b>',
    email: 'rina@example.com',
    password: PASSWORD,
    phone: '+8801712345678',
    ...fields,
  };
  const { body } = await browser.post('/api/auth/register', details).expect(201);
  return { browser, account: body.data.user };
};

describe('confirming an address', () => {
  it('works once, through the link that was sent', async () => {
    const { browser, account } = await joinAs();
    expect(account).toMatchObject({ emailOn: true, emailConfirmed: false });
    const [mail] = sentTo('rina@example.com');
    expect(mail.text).toContain('https://nest.example/confirm-email#');
    const token = secretIn(mail);
    expect(JSON.stringify(await AccountToken.find().lean())).not.toContain(token);

    const guest = await visitor();
    await guest.post('/api/auth/confirm-email', { token: 'wrong' }).expect(400);
    await guest.post('/api/auth/confirm-email', { token: { $ne: null } }).expect(400);
    await guest.post('/api/auth/confirm-email', { token }).expect(200);
    await guest.post('/api/auth/confirm-email', { token }).expect(400);
    const { body } = await browser.get('/api/auth/me');
    expect(body.data.user.emailConfirmed).toBe(true);
  });

  it('sends at most three links an hour', async () => {
    const { browser } = await joinAs();
    for (let i = 0; i < 4; i += 1) await browser.post('/api/auth/confirmation').expect(200);
    expect(sentTo('rina@example.com')).toHaveLength(3);
  });

  it('cannot use one kind of link for the other, or an old one', async () => {
    await joinAs();
    const token = secretIn(sentTo('rina@example.com')[0]);
    const guest = await visitor();
    await guest
      .post('/api/auth/reset-password', { token, newPassword: makePassword() })
      .expect(400);
    expect(await useToken(token, 'confirm', daysFromNow(3))).toBeNull();
  });
});

describe('a forgotten password', () => {
  it('gives the same answer for an address without an account', async () => {
    await createUser('tenant', { email: 'mitu@example.com' });
    const guest = await visitor();
    const ask = async (email) => (await guest.post('/api/auth/forgot-password', { email })).body;
    expect(await ask('mitu@example.com')).toEqual(await ask('nobody@example.com'));
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(sentTo('mitu@example.com')).toHaveLength(1);
  });

  it('is replaced through the link, which signs other devices out', async () => {
    const other = await signedIn('tenant', { email: 'mitu@example.com', language: 'bn' });
    await User.updateOne(
      { _id: other.user._id },
      { passwordChangedAt: new Date(Date.now() - 60_000) }
    );
    const guest = await visitor();
    await guest.post('/api/auth/forgot-password', { email: 'Mitu@example.com' }).expect(200);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const [mail] = sentTo('mitu@example.com');
    expect(mail.subject).toMatch(/[\u0980-\u09ff]/);

    const token = secretIn(mail);
    const newPassword = makePassword();
    await guest.post('/api/auth/reset-password', { token, newPassword: 'weak' }).expect(400);
    // Two seconds later, so the other sign-in is clearly older
    vi.useFakeTimers({ now: Date.now() + 2000, toFake: ['Date'] });
    try {
      await guest.post('/api/auth/reset-password', { token, newPassword }).expect(200);
      expect((await guest.get('/api/auth/me')).body.data.user.emailConfirmed).toBe(true);
      expect((await other.get('/api/auth/me')).status).toBe(401);
      await guest.post('/api/auth/reset-password', { token, newPassword }).expect(400);
      const again = await visitor();
      await again
        .post('/api/auth/login', { email: 'mitu@example.com', password: newPassword })
        .expect(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not open an account that was switched off', async () => {
    await createUser('tenant', { email: 'off@example.com' });
    const guest = await visitor();
    await guest.post('/api/auth/forgot-password', { email: 'off@example.com' }).expect(200);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await User.updateOne({ email: 'off@example.com' }, { isActive: false });
    const token = secretIn(sentTo('off@example.com')[0]);
    await guest
      .post('/api/auth/reset-password', { token, newPassword: makePassword() })
      .expect(400);
  });
});

describe('news by email', () => {
  const askToBook = async (ownerFields) => {
    const owner = await createUser('owner', ownerFields);
    const home = await createProperty(owner, { title: 'Flat <script>' });
    const tenant = await signedIn('tenant');
    await tenant
      .post('/api/bookings', {
        property: home._id,
        startDate: daysFromNow(3),
        endDate: daysFromNow(9),
      })
      .expect(201);
    return sentTo(owner.email);
  };

  it('reaches people who confirmed their address', async () => {
    const [mail] = await askToBook(confirmed);
    expect(mail.subject).toBe('New booking request');
    expect(mail.text).toContain('https://nest.example/dashboard?tab=bookings');
    expect(mail.html).toContain('Flat &lt;script&gt;');
  });

  it('does not reach the others', async () => {
    expect(await askToBook({})).toHaveLength(0);
    expect(await askToBook({ ...confirmed, mutedEmails: ['bookings'] })).toHaveLength(0);
    expect(await askToBook({ ...confirmed, isActive: false })).toHaveLength(0);
  });

  it('can be chosen in the settings', async () => {
    const owner = await signedIn('owner', confirmed);
    const { body } = await owner
      .put('/api/auth/me', { mutedEmails: ['reviews', 'made-up'] })
      .expect(200);
    expect(body.data.user.mutedEmails).toEqual(['reviews']);
    expect((await owner.get('/api/auth/me')).body.data.user.mutedEmails).toEqual(['reviews']);
  });

  it('never stops the action it is about', async () => {
    send.mockRejectedValue(new Error('No connection'));
    expect(await askToBook(confirmed)).toHaveLength(1);
  });
});

it('everything else works without email', async () => {
  vi.stubEnv('SMTP_USER', '');
  const { browser, account } = await joinAs();
  expect(account.emailOn).toBe(false);
  await browser.post('/api/auth/confirmation').expect(503);
  const { body } = await browser
    .post('/api/auth/forgot-password', { email: 'rina@example.com' })
    .expect(503);
  expect(body.message).toBe('This site cannot send email right now');
  expect(send).not.toHaveBeenCalled();
  expect(await AccountToken.countDocuments()).toBe(0);
});

it("goes through Gmail's web API when that is set up", async () => {
  send.mockRestore();
  for (const name of ['CLIENT_ID', 'CLIENT_SECRET', 'REFRESH_TOKEN']) {
    vi.stubEnv(`GMAIL_${name}`, `made-up-${name}`);
  }
  const requests = [];
  vi.stubGlobal('fetch', async (url, options) => {
    requests.push({ url, ...options });
    return Response.json({ access_token: 'made-up', expires_in: 3600 });
  });
  try {
    const mail = { to: 'a@example.com', subject: 'বুকিং', text: 'Hello', html: '<p>Hello</p>' };
    await mailer.send(mail);
    await mailer.send(mail);
  } finally {
    vi.unstubAllGlobals();
  }
  // One sign-in serves both messages
  expect(requests.map(({ url }) => new URL(url).hostname)).toEqual([
    'oauth2.googleapis.com',
    'gmail.googleapis.com',
    'gmail.googleapis.com',
  ]);
  const message = Buffer.from(JSON.parse(requests[1].body).raw, 'base64url').toString();
  expect(message).toContain('From: UrbanNest <site@example.com>');
  expect(message).toContain('To: a@example.com');
});
