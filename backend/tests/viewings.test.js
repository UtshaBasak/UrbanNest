import request from 'supertest';
import { describe, expect, it } from 'vitest';
import Notification from '../models/Notification.js';
import Viewing from '../models/Viewing.js';
import { sendViewingReminders } from '../utils/viewings.js';
import { app, createProperty, createUser, daysFromNow, signedIn } from './helpers/app.js';

const HOUR_MS = 60 * 60 * 1000;
const hoursFromNow = (hours) => new Date(Date.now() + hours * HOUR_MS);
const newsOf = async ({ user }) =>
  (await Notification.find({ user: user._id }).sort({ createdAt: 1 }).lean()).map(
    ({ type }) => type
  );
const book = (person, viewing) => person.put(`/api/viewings/${viewing._id}/book`, {});
const cancel = (person, viewing) => person.put(`/api/viewings/${viewing._id}/cancel`);

const scene = async (fields = {}) => {
  const [owner, tenant] = [await signedIn('owner'), await signedIn('tenant')];
  const home = await createProperty(owner.user);
  const viewing = await Viewing.create({
    property: home._id,
    owner: owner.user._id,
    startsAt: daysFromNow(3),
    ...fields,
  });
  return { owner, tenant, home, viewing };
};

describe('offering times', () => {
  it('is for the owner of the listing, in the future, without overlaps', async () => {
    const owner = await signedIn('owner');
    const home = await createProperty(owner.user);
    const offer = (person, ...times) => person.post('/api/viewings', { property: home._id, times });
    const [first, second] = [daysFromNow(2), hoursFromNow(49)];
    const { body } = await offer(owner, first, second, first).expect(201);
    expect(body.data.added).toBe(2);
    await offer(owner, new Date(first.getTime() + 60_000)).expect(409);
    await offer(owner, daysFromNow(-1)).expect(400);
    await offer(owner, daysFromNow(200)).expect(400);
    await offer(owner, 'soon').expect(400);
    await offer(owner).expect(400);
    await offer(await signedIn('owner'), daysFromNow(4)).expect(403);
    await offer(await signedIn('tenant'), daysFromNow(4)).expect(403);

    const open = await request(app).get(`/api/viewings/property/${home._id}`).expect(200);
    expect(open.body.data.times).toHaveLength(2);
  });
});

describe('taking a time', () => {
  it('goes to one tenant only, and the owner hears about it', async () => {
    const { owner, tenant, home, viewing } = await scene();
    const rival = await signedIn('tenant');
    const answers = await Promise.all([book(tenant, viewing), book(rival, viewing)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await newsOf(owner)).toEqual(['viewing_booked']);
    const { body } = await request(app).get(`/api/viewings/property/${home._id}`);
    // Who is coming is between the two of them
    expect(body.data).toEqual({ times: [], mine: null });
  });

  it('is once per home, and never for a time that has passed', async () => {
    const { owner, tenant, home, viewing } = await scene();
    const times = { property: home._id, owner: owner.user._id };
    const later = await Viewing.create({ ...times, startsAt: daysFromNow(4) });
    const past = await Viewing.create({ ...times, startsAt: daysFromNow(-1) });
    await book(await signedIn('tenant'), past).expect(409);
    await book(tenant, viewing).expect(200);
    await book(tenant, later).expect(409);
    const { body } = await tenant.get('/api/viewings/my').expect(200);
    expect(body.data.upcoming).toHaveLength(1);
    expect(body.data.upcoming[0].owner.name).toBe(owner.user.name);
  });
});

describe('cancelling', () => {
  it('by the tenant opens the time again', async () => {
    const { owner, tenant, viewing } = await scene();
    await book(tenant, viewing).expect(200);
    await cancel(await signedIn('tenant'), viewing).expect(403);
    await cancel(tenant, viewing).expect(200);
    expect(await newsOf(owner)).toEqual(['viewing_booked', 'viewing_cancelled_by_tenant']);
    expect(await Viewing.findById(viewing._id)).toMatchObject({ status: 'open', tenant: null });
  });

  it('by the owner ends it, and tells the tenant', async () => {
    const { owner, tenant, viewing } = await scene();
    await book(tenant, viewing).expect(200);
    await cancel(owner, viewing).expect(200);
    await cancel(owner, viewing).expect(409);
    expect(await newsOf(tenant)).toEqual(['viewing_cancelled_by_owner']);
  });

  it('happens by itself when the listing or an account goes', async () => {
    const first = await scene();
    await book(first.tenant, first.viewing).expect(200);
    await first.owner.delete(`/api/properties/${first.home._id}`).expect(200);
    expect(await newsOf(first.tenant)).toEqual(['viewing_cancelled_by_owner']);

    const second = await scene();
    await book(second.tenant, second.viewing).expect(200);
    await second.tenant.delete('/api/auth/me').expect(200);
    expect(await newsOf(second.owner)).toContain('viewing_cancelled_by_tenant');
    expect((await Viewing.findById(second.viewing._id)).status).toBe('open');
  });
});

describe('reminders', () => {
  const booked = async (startsAt, bookedAt) => {
    const tenant = { user: await createUser() };
    const all = await scene({ startsAt, bookedAt, status: 'booked', tenant: tenant.user._id });
    return { ...all, tenant };
  };

  it('reach both sides once, also when two servers send them', async () => {
    const { owner, tenant } = await booked(hoursFromNow(20), daysFromNow(-2));
    await Promise.all([sendViewingReminders(), sendViewingReminders()]);
    await sendViewingReminders();
    expect(await newsOf(tenant)).toEqual(['viewing_reminder']);
    expect(await newsOf(owner)).toEqual(['viewing_reminder']);
  });

  it.each([
    ['two days ahead', 48, -100, 0],
    ['tomorrow, but chosen a moment ago', 20, 0, 0],
    ['in an hour, and chosen this morning', 1, -6, 1],
    ['already begun', -1, -100, 0],
  ])('for a visit %s', async (_name, startsIn, bookedIn, count) => {
    const { tenant } = await booked(hoursFromNow(startsIn), hoursFromNow(bookedIn));
    await sendViewingReminders();
    expect(await newsOf(tenant)).toHaveLength(count);
  });

  it('clears times nobody took', async () => {
    const { viewing } = await scene({ startsAt: daysFromNow(-1) });
    await sendViewingReminders();
    expect(await Viewing.findById(viewing._id)).toBeNull();
  });
});
