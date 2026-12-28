import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mailer } from '../config/mailer.js';
import AuditLog from '../models/AuditLog.js';
import Booking from '../models/Booking.js';
import Notification from '../models/Notification.js';
import Property from '../models/Property.js';
import User from '../models/User.js';
import Viewing from '../models/Viewing.js';
import {
  PASSWORD,
  createBooking,
  createProperty,
  createUser,
  daysFromNow,
  makePassword,
  signedIn,
  visitor,
} from './helpers/app.js';

const BOSS = 'boss@example.com';
const confirmed = { emailConfirmedAt: new Date() };
const newsOf = async (user) =>
  (await Notification.find({ user: user._id }).sort({ createdAt: 1 }).lean()).map(
    ({ type, title }) => type || title
  );
const actions = async () =>
  (await AuditLog.find().sort({ createdAt: 1 }).lean()).map(({ action }) => action);

let send;
beforeEach(() => {
  vi.stubEnv('SMTP_USER', 'site@example.com');
  vi.stubEnv('SMTP_PASS', 'not-a-real-one');
  vi.stubEnv('ADMIN_EMAILS', `someone@example.com, ${BOSS.toUpperCase()}`);
  send = vi.spyOn(mailer, 'send').mockResolvedValue();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
const linkFor = (address) => {
  const mail = send.mock.calls.map(([sent]) => sent).findLast(({ to }) => to === address);
  return /#([\w-]+)/.exec(mail.text)[1];
};
const roleOf = async (email) => (await User.findOne({ email })).role;

describe('an address in ADMIN_EMAILS', () => {
  const join = async () => {
    const browser = await visitor();
    await browser
      .post('/api/auth/register', {
        name: 'The Boss',
        email: BOSS,
        password: PASSWORD,
        phone: '+8801712345678',
      })
      .expect(201);
    return browser;
  };

  it('becomes administrator once it is confirmed, and not before', async () => {
    const browser = await join();
    const login = { email: BOSS, password: PASSWORD };
    await browser.post('/api/auth/login', login).expect(200);
    expect(await roleOf(BOSS)).toBe('tenant');
    const { body } = await browser.post('/api/auth/confirm-email', { token: linkFor(BOSS) });
    expect(body.data.isAdmin).toBe(true);
    expect((await browser.get('/api/admin/stats')).status).toBe(200);
  });

  it('cannot be taken by a stranger who joined with it, even if the link is opened', async () => {
    const stranger = await join();
    const token = linkFor(BOSS);
    const owner = await visitor();
    await owner.post('/api/auth/confirm-email', { token }).expect(403);
    expect(await User.countDocuments({ emailConfirmedAt: { $ne: null } })).toBe(0);
    expect((await stranger.get('/api/admin/stats')).status).toBe(403);

    // The real owner takes the account back with a new password
    await owner.post('/api/auth/forgot-password', { email: BOSS }).expect(200);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    vi.useFakeTimers({ now: Date.now() + 3000, toFake: ['Date'] });
    try {
      await owner
        .post('/api/auth/reset-password', { token: linkFor(BOSS), newPassword: makePassword() })
        .expect(200);
      expect((await owner.get('/api/admin/stats')).status).toBe(200);
      expect((await stranger.get('/api/admin/stats')).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });

  it('counts at the next sign-in when it was confirmed earlier', async () => {
    await createUser('owner', { email: BOSS, ...confirmed });
    await createUser('owner', { email: 'other@example.com', ...confirmed });
    for (const email of [BOSS, 'other@example.com']) {
      const browser = await visitor();
      await browser.post('/api/auth/login', { email, password: PASSWORD }).expect(200);
    }
    expect(await roleOf(BOSS)).toBe('admin');
    expect(await roleOf('other@example.com')).toBe('owner');
  });

  it('is taken out in the settings; other administrators in the panel', async () => {
    const admin = await signedIn('admin');
    const [listed, other] = [await createUser('admin', { email: BOSS }), await createUser('admin')];
    const remove = (id) => admin.delete(`/api/admin/admins/${id}`);
    await remove(admin.user._id).expect(403);
    await remove(listed._id).expect(409);
    await remove(other._id).expect(200);
    const { body } = await admin.get('/api/admin/admins').expect(200);
    expect(body.data.admins).toHaveLength(2);
    expect(await actions()).toEqual(['admin_removed']);
  });
});

describe('bookings and viewings', () => {
  it('can be found and cancelled, and both sides hear why', async () => {
    const admin = await signedIn('admin');
    const owner = await createUser('owner', { name: 'Findable Fatema' });
    const tenant = await createUser();
    const home = await createProperty(owner, {
      title: 'Corner shop',
      availabilityStatus: 'Booked',
    });
    const booking = await createBooking(tenant, home);
    await createBooking(tenant, await createProperty(owner, { title: 'Another' }));
    const found = await admin.get('/api/admin/bookings?search=corner&status=approved').expect(200);
    expect(found.body.data.bookings.map(({ _id }) => _id)).toEqual([String(booking._id)]);

    const cancel = `/api/admin/bookings/${booking._id}/cancel`;
    await admin.put(cancel, { reason: '' }).expect(400);
    await admin.put(cancel, { reason: 'The listing was a fake' }).expect(200);
    await admin.put(cancel, { reason: 'The listing was a fake' }).expect(400);
    expect((await Booking.findById(booking._id)).status).toBe('cancelled');
    expect((await Property.findById(home._id)).availabilityStatus).toBe('Available');

    const viewing = await Viewing.create({
      property: home._id,
      owner: owner._id,
      tenant: tenant._id,
      startsAt: daysFromNow(2),
      status: 'booked',
    });
    const { body } = await admin.get('/api/admin/viewings?search=fatema').expect(200);
    expect(body.data.viewings).toHaveLength(1);
    await admin.put(`/api/admin/viewings/${viewing._id}/cancel`).expect(200);
    for (const person of [owner, tenant]) {
      expect(await newsOf(person)).toEqual([
        'booking_cancelled_by_admin',
        'viewing_cancelled_by_admin',
      ]);
    }
    expect(await actions()).toEqual(['booking_cancelled', 'viewing_cancelled']);
  });
});

describe('listings', () => {
  it('can be hidden, found and restored', async () => {
    const admin = await signedIn('admin');
    const home = await createProperty(await createUser('owner'));
    await admin.delete(`/api/properties/${home._id}`).expect(200);
    const count = async (show) =>
      (await admin.get(`/api/admin/properties?show=${show}`)).body.data.pagination.total;
    expect([await count('live'), await count('hidden'), await count('all')]).toEqual([0, 1, 1]);
    await admin.put(`/api/admin/properties/${home._id}/restore`).expect(200);
    await admin
      .put(`/api/properties/${home._id}`, { availabilityStatus: 'Under Construction' })
      .expect(200);
    expect(await count('live')).toBe(1);
    expect(await actions()).toEqual(['listing_hidden', 'listing_restored', 'listing_edited']);
  });
});

describe('members', () => {
  it('can be edited and given the badge; a deleted person leaves no name in the log', async () => {
    const admin = await signedIn('admin');
    const owner = await createUser('owner');
    await admin.put(`/api/users/${owner._id}`, { name: 'New Name' }).expect(200);
    await admin.put(`/api/admin/users/${owner._id}/verification`).expect(200);
    expect((await User.findById(owner._id)).verifiedAt).not.toBeNull();
    await admin.delete(`/api/admin/users/${owner._id}`).expect(200);
    expect(await actions()).toEqual(['member_edited', 'badge_given', 'member_deleted']);
    expect(JSON.stringify(await AuditLog.find().lean())).not.toContain('New Name');
  });
});

describe('announcements', () => {
  const words = { title: 'Eid hours', message: 'We answer more slowly.\nEid Mubarak!' };

  it('reach the audience, and by email only those who want them', async () => {
    const admin = await signedIn('admin');
    const [owner, tenant] = [await createUser('owner', confirmed), await createUser()];
    await createUser('owner', { ...confirmed, mutedEmails: ['announcements'] });
    await createUser('owner', { isActive: false });
    const { body } = await admin.get('/api/admin/announcements/audience?audience=owners');
    expect(body.data).toEqual({ people: 2, byEmail: 1 });

    const sent = await admin
      .post('/api/admin/announcements', { audience: 'owners', byEmail: true, ...words })
      .expect(201);
    expect(sent.body.data).toEqual({ people: 2, emails: 1 });
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0][0].to).toBe(owner.email);
    expect(await newsOf(owner)).toEqual(['Eid hours']);
    expect(await newsOf(tenant)).toEqual([]);

    await admin
      .post('/api/admin/announcements', { audience: 'one', user: String(tenant._id), ...words })
      .expect(201);
    expect(await newsOf(tenant)).toEqual(['Eid hours']);
  });

  it('are for administrators, and link only to this site', async () => {
    const path = '/api/admin/announcements';
    const owner = await signedIn('owner');
    await owner.post(path, { audience: 'everyone', ...words }).expect(403);
    const admin = await signedIn('admin');
    for (const link of ['https://evil.example', '//evil.example', 'javascript:alert(1)']) {
      const { status } = await admin.post(path, { audience: 'everyone', link, ...words });
      expect(status).toBe(400);
    }
    expect(await Notification.countDocuments()).toBe(0);
  });
});

it('the activity log lists what administrators did, and not what members did', async () => {
  const [admin, owner] = [await signedIn('admin'), await signedIn('owner')];
  const mine = await createProperty(owner.user);
  await owner.delete(`/api/properties/${mine._id}`).expect(200);
  const theirs = await createProperty(owner.user, { title: 'Fake flat' });
  await admin.delete(`/api/admin/properties/${theirs._id}`).expect(200);
  const { body } = await admin.get('/api/admin/activity').expect(200);
  expect(body.data.activity).toHaveLength(1);
  expect(body.data.activity[0]).toMatchObject({
    action: 'listing_deleted',
    label: 'Fake flat',
    actorName: admin.user.name,
  });
  await owner.get('/api/admin/activity').expect(403);
});
