import { describe, expect, it } from 'vitest';
import Agreement from '../models/Agreement.js';
import Notification from '../models/Notification.js';
import Property from '../models/Property.js';
import { createBooking, createProperty, signedIn } from './helpers/app.js';

const terms = {
  purpose: 'A grocery shop',
  deposit: 60000,
  noticeDays: 30,
  bills: 'গ্যাস ও পানি ভাড়ার মধ্যে',
  rules: 'No smoking',
};
const scene = async (fields) => {
  const [owner, tenant] = [await signedIn('owner'), await signedIn('tenant')];
  const home = await createProperty(owner.user, { title: 'Garden flat', price: 30000 });
  const booking = await createBooking(tenant.user, home, { monthlyRent: 30000, ...fields });
  const address = `/api/agreements/${booking._id}`;
  const read = async (person) => (await person.get(address).expect(200)).body.data;
  const save = (person, changes) => person.put(address, { ...terms, ...changes });
  return { owner, tenant, home, booking, address, read, save };
};
const newsOf = async ({ user }) =>
  (await Notification.find({ user: user._id }).sort({ createdAt: 1 }).lean()).map(
    ({ type }) => type
  );

describe('writing an agreement', () => {
  it('starts from the listing and the booking, and stays private until it is sent', async () => {
    const { owner, tenant, address, read, save } = await scene();
    const start = await read(owner);
    expect(start).toMatchObject({
      canEdit: true,
      agreement: null,
      facts: { home: 'Garden flat, Dhanmondi, Dhaka', monthlyRent: 30000 },
      defaults: { deposit: 30000, noticeDays: 30 },
    });
    await save(tenant).expect(403);
    await save(owner, { deposit: -1 }).expect(400);
    await save(owner).expect(200);
    expect(await read(tenant)).toMatchObject({ canEdit: false, agreement: null });
    await tenant.get(`${address}/pdf`).expect(404);
    expect(await newsOf(tenant)).toEqual([]);

    await save(owner, { send: true }).expect(200);
    expect((await read(tenant)).agreement).toMatchObject({ status: 'sent', ...terms });
    expect(await newsOf(tenant)).toEqual(['agreement_sent']);
  });

  it('remembers the rules an owner used before', async () => {
    const { owner, tenant, save } = await scene();
    await save(owner).expect(200);
    const other = await createProperty(owner.user);
    const next = await createBooking(tenant.user, other);
    const { body } = await owner.get(`/api/agreements/${next._id}`).expect(200);
    // Not what it is used for: that belongs to one property
    expect(body.data.defaults).toMatchObject({ rules: 'No smoking', purpose: '' });
  });

  it('is for approved bookings, and for the two people in it', async () => {
    const { owner, address, save } = await scene({ status: 'pending' });
    expect((await save(owner, { send: true })).status).toBe(409);
    expect((await (await signedIn('tenant')).get(address)).status).toBe(404);
  });
});

describe('agreeing', () => {
  it('is to the text the tenant has read, and then it is fixed', async () => {
    const { owner, tenant, home, address, read, save } = await scene();
    await save(owner, { send: true }).expect(200);
    const { version } = (await read(tenant)).agreement;
    await save(owner, { send: true, deposit: 90000 }).expect(200);
    await tenant.put(`${address}/confirm`, { version }).expect(409);
    const latest = (await read(tenant)).agreement;
    expect(latest.deposit).toBe(90000);
    await owner.put(`${address}/confirm`, { version: latest.version }).expect(403);
    await tenant.put(`${address}/confirm`, { version: latest.version }).expect(200);
    expect(await newsOf(owner)).toEqual(['agreement_agreed']);

    await save(owner, { deposit: 1 }).expect(409);
    expect(await Agreement.countDocuments()).toBe(1);
    // The listing can change; the agreement does not
    await Property.updateOne({ _id: home._id }, { title: 'Renamed', price: 99999 });
    const { agreement, canEdit } = await read(owner);
    expect(canEdit).toBe(false);
    expect(agreement).toMatchObject({ status: 'agreed', monthlyRent: 30000, deposit: 90000 });
    expect(agreement.home).toContain('Garden flat');
  });

  it('gives both a PDF, in either language', async () => {
    const { owner, tenant, address, save } = await scene();
    await save(owner, { send: true, rules: 'নিয়ম '.repeat(600) }).expect(200);
    for (const [person, language] of [
      [owner, 'en'],
      [tenant, 'bn'],
    ]) {
      const pdf = await person.get(`${address}/pdf?language=${language}`).expect(200);
      expect(pdf.headers['content-type']).toBe('application/pdf');
      expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');
    }
  });
});
