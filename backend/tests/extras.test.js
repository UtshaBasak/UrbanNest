import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mailer } from '../config/mailer.js';
import Invite from '../models/Invite.js';
import Notification from '../models/Notification.js';
import SearchLog from '../models/SearchLog.js';
import { PASSWORD, createUser, daysFromNow, signedIn, visitor } from './helpers/app.js';

let send;
beforeEach(() => {
  vi.stubEnv('SMTP_USER', 'site@example.com');
  vi.stubEnv('SMTP_PASS', 'not-a-real-one');
  send = vi.spyOn(mailer, 'send').mockResolvedValue();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
const confirmed = { emailConfirmedAt: new Date() };
const newsOf = (user, type) => Notification.countDocuments({ user, type });
const FRIEND = 'rafi@example.com';

describe('popular searches', () => {
  it('are names the site knows, that several people found something with', async () => {
    const log = (text, visitor, fields = {}) =>
      SearchLog.create({ key: `${text}${visitor}`, visitor, text, found: 3, ...fields });
    await log('dhanmondi', 'a');
    await log('ধানমন্ডি', 'b');
    await log('gulshan', 'a');
    for (const name of ['a', 'b', 'c']) {
      await log('call 01700000000', name);
      await log('uttara', name, { found: 0 });
      await log('mirpur', name, { createdAt: daysFromNow(-40) });
    }
    const { body } = await (await visitor()).get('/api/searches/popular').expect(200);
    expect(body.data.popular).toEqual(['Dhanmondi']);
  });
});

describe('inviting a friend', () => {
  it('writes once, with a name that cannot hold a link, and tells when they joined', async () => {
    const member = await signedIn('tenant', { ...confirmed, name: 'Tara www.bad.example/x <b>' });
    await member.post('/api/invites', { email: FRIEND }).expect(202);
    const [[mail]] = send.mock.calls;
    expect(mail.to).toBe(FRIEND);
    expect(mail.subject).toBe('Tara www bad example x b invites you to UrbanNest');
    expect(JSON.stringify(await Invite.find().lean())).not.toContain('rafi');

    // Someone else, the same friend; and someone who is a member already
    const other = await signedIn('owner', confirmed);
    const known = await createUser('tenant');
    const answers = [];
    for (const email of [FRIEND, known.email]) {
      answers.push((await other.post('/api/invites', { email }).expect(202)).body);
    }
    expect(send).toHaveBeenCalledTimes(1);
    expect(answers[0]).toEqual(answers[1]);
    expect((await other.get('/api/invites')).body.data).toEqual({ sent: 2, joined: 0, left: 8 });

    const friend = await visitor();
    await friend
      .post('/api/auth/register', {
        name: 'Rafi Khan',
        email: FRIEND,
        password: PASSWORD,
        phone: '+8801712345678',
      })
      .expect(201);
    expect(await newsOf(member.user._id, 'friend_joined')).toBe(0);
    const token = /#([\w-]+)/.exec(send.mock.calls.at(-1)[0].text)[1];
    await friend.post('/api/auth/confirm-email', { token }).expect(200);
    expect(await newsOf(member.user._id, 'friend_joined')).toBe(1);
    expect((await member.get('/api/invites')).body.data).toMatchObject({ sent: 1, joined: 1 });
    const { body } = await friend.get('/api/auth/me');
    expect(await newsOf(body.data.user.id, 'welcome_tenant')).toBe(1);
  });

  it('needs a confirmed address, and stops after ten a day', async () => {
    const unsure = await signedIn('tenant');
    await unsure.post('/api/invites', { email: FRIEND }).expect(400);
    const member = await signedIn('tenant', confirmed);
    for (let i = 0; i < 10; i += 1) {
      await member.post('/api/invites', { email: `friend${i}@example.com` }).expect(202);
    }
    const { status } = await member.post('/api/invites', { email: FRIEND });
    expect(status).toBe(429);
    await (await visitor()).get('/api/invites').expect(401);
  });
});
