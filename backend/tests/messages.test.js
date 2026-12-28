import { describe, expect, it } from 'vitest';
import Booking from '../models/Booking.js';
import Conversation from '../models/Conversation.js';
import Notification from '../models/Notification.js';
import { createBooking, createProperty, daysFromNow, signedIn } from './helpers/app.js';

const scene = async (fields) => {
  const [owner, tenant] = [await signedIn('owner'), await signedIn('tenant')];
  const home = await createProperty(owner.user);
  const booking = await createBooking(tenant.user, home, fields);
  const address = `/api/messages/${booking._id}`;
  const write = (person, text) => person.post(address, { text });
  const read = async (person) => (await person.get(address).expect(200)).body.data;
  return { owner, tenant, home, booking, address, write, read };
};
const newsOf = ({ user }) =>
  Notification.find({ user: user._id, type: 'message_received' }).sort({ createdAt: 1 }).lean();
const badge = async (person) =>
  (await person.get('/api/notifications/my').expect(200)).body.data.unreadMessages;

describe('a conversation', () => {
  it('is between the two people of a booking', async () => {
    const { owner, tenant, write, read, address } = await scene({ status: 'pending' });
    expect((await read(tenant)).messages).toEqual([]);
    await write(tenant, '  Is the lift working? ').expect(201);
    await write(owner, 'Yes, it is.').expect(201);
    const seen = await read(tenant);
    expect(seen.messages.map(({ text }) => text)).toEqual(['Is the lift working?', 'Yes, it is.']);
    expect(seen).toMatchObject({ canWrite: true, hasMore: false, blockedByMe: false });
    expect(seen.other.name).toBe(owner.user.name);
    expect(seen.other).not.toHaveProperty('blocked');

    await write(tenant, '   ').expect(400);
    await write(tenant, { $gt: '' }).expect(400);
    const stranger = await signedIn('tenant');
    await stranger.get(address).expect(404);
    await write(stranger, 'Hello?').expect(404);
    // Administrators read a conversation only through a report
    await (await signedIn('admin')).get(address).expect(403);
  });

  it('counts what is unread, and gives one notification until it is read', async () => {
    const { owner, tenant, write, read } = await scene();
    await Promise.all(['One', 'Two', 'Three'].map((text) => write(tenant, text)));
    expect(await Conversation.countDocuments()).toBe(1);
    expect(await badge(owner)).toBe(3);
    expect(await badge(tenant)).toBe(0);
    expect(await newsOf(owner)).toHaveLength(1);

    const { body } = await owner.get('/api/messages').expect(200);
    expect(body.data.conversations[0]).toMatchObject({ unread: 3, lastIsMine: false });
    await read(owner);
    expect(await badge(owner)).toBe(0);
    expect((await newsOf(owner))[0].read).toBe(true);
    await write(tenant, 'Four').expect(201);
    expect(await newsOf(owner)).toHaveLength(2);
  });

  it('shows the newest messages first, and more when asked', async () => {
    const { tenant, write, address } = await scene();
    for (const text of ['1', '2', '3']) await write(tenant, text).expect(201);
    const { body } = await tenant.get(`${address}?limit=2`);
    expect(body.data.messages.map(({ text }) => text)).toEqual(['2', '3']);
    expect(body.data.hasMore).toBe(true);
  });
});

describe('blocking', () => {
  it('stops messages both ways and new requests, until it is undone', async () => {
    const { owner, tenant, home, write, read, address } = await scene({ status: 'completed' });
    await owner.put(`${address}/block`).expect(200);
    await write(tenant, 'Hello').expect(403);
    await write(owner, 'Hello').expect(403);
    expect(await read(tenant)).toMatchObject({ canWrite: false, blockedByMe: false });
    expect(await read(owner)).toMatchObject({ canWrite: false, blockedByMe: true });
    const dates = { startDate: daysFromNow(100), endDate: daysFromNow(130) };
    await tenant.post('/api/bookings', { property: home._id, ...dates }).expect(403);

    await owner.delete(`${address}/block`).expect(200);
    await write(tenant, 'Hello').expect(201);
  });
});

describe('reporting', () => {
  it('lets an administrator read that conversation and close the report', async () => {
    const admin = await signedIn('admin');
    const { tenant, owner, write, address } = await scene();
    await tenant.post(`${address}/report`, { reason: 'Very rude' }).expect(404);
    await write(owner, 'Go away').expect(201);
    await tenant.post(`${address}/report`, { reason: 'no' }).expect(400);
    await tenant.post(`${address}/report`, { reason: 'Very rude' }).expect(201);
    await tenant.post(`${address}/report`, { reason: 'Very rude' }).expect(409);

    await owner.get('/api/admin/reports').expect(403);
    const { body } = await admin.get('/api/admin/reports').expect(200);
    const [report] = body.data.reports;
    expect(report.messages.map(({ text }) => text)).toEqual(['Go away']);
    expect(report.reported.name).toBe(owner.user.name);
    await admin.put(`/api/admin/reports/${report._id}/close`).expect(200);
    await admin.put(`/api/admin/reports/${report._id}/close`).expect(404);
  });
});

it('removing a booking from your history leaves it, and the messages, to the other side', async () => {
  const { owner, tenant, booking, write, read } = await scene({ status: 'completed' });
  await write(tenant, 'Thank you for everything').expect(201);
  await tenant.delete(`/api/bookings/${booking._id}`).expect(200);
  const totalOf = async (person) =>
    (await person.get('/api/bookings/my')).body.data.pagination.total;
  expect(await totalOf(tenant)).toBe(0);
  expect(await totalOf(owner)).toBe(1);
  expect((await read(owner)).messages).toHaveLength(1);

  const admin = await signedIn('admin');
  await admin.delete(`/api/bookings/${booking._id}`).expect(200);
  expect(await Booking.countDocuments()).toBe(0);
  expect(await Conversation.countDocuments()).toBe(0);
});
