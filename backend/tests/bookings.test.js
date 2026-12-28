import { describe, expect, it } from 'vitest';
import Booking from '../models/Booking.js';
import Notification from '../models/Notification.js';
import Property from '../models/Property.js';
import { settleBookings } from '../utils/bookingLifecycle.js';
import { createBooking, createProperty, createUser, daysFromNow, signedIn } from './helpers/app.js';

const statusOf = async ({ _id }) => (await Property.findById(_id)).availabilityStatus;
const ask = (tenant, property, from, to, extra = {}) => {
  // From one reading of the clock: a millisecond between two would count as another day
  const start = daysFromNow(from);
  const end = new Date(start.getTime() + (to - from) * 24 * 60 * 60 * 1000);
  return tenant.post('/api/bookings', {
    property: String(property._id),
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    ...extra,
  });
};

describe('asking to book', () => {
  it('charges by the day and tells the owner', async () => {
    const owner = await createUser('owner');
    const property = await createProperty(owner, { price: 30000 });
    const tenant = await signedIn('tenant');
    const { body } = await ask(tenant, property, 5, 20).expect(201);
    expect(body.data.booking).toMatchObject({ status: 'pending', totalAmount: 15000 });
    expect(await Notification.countDocuments({ user: owner._id })).toBe(1);
  });

  it.each([
    ['ends before it starts', 10, 5],
    ['starts in the past', -5, 5],
  ])('refuses a stay that %s', async (_name, from, to) => {
    const property = await createProperty(await createUser('owner'));
    await ask(await signedIn('tenant'), property, from, to).expect(400);
  });

  it('refuses dates that are taken and allows the ones after', async () => {
    const property = await createProperty(await createUser('owner'));
    await createBooking(await createUser(), property, { endDate: daysFromNow(20) });
    const tenant = await signedIn('tenant');
    const { body } = await ask(tenant, property, 10, 40).expect(409);
    expect(body.conflictingBookings).toHaveLength(1);
    expect((await ask(tenant, property, 21, 40)).status).toBe(201);
  });

  it('is for tenants, and not for homes off the market', async () => {
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user, { availabilityStatus: 'Not Available' });
    expect((await ask(owner, property, 1, 9)).status).toBe(403);
    await ask(await signedIn('tenant'), property, 1, 9).expect(400);
  });
});

describe('deciding a request', () => {
  it('belongs to the owner of the listing', async () => {
    const property = await createProperty(await createUser('owner'));
    const booking = await createBooking(await createUser(), property, { status: 'pending' });
    const stranger = await signedIn('owner');
    expect(
      (await stranger.put(`/api/bookings/${booking._id}/status`, { status: 'approved' })).status
    ).toBe(403);
  });

  it('marks the home as booked and tells the tenant', async () => {
    const owner = await signedIn('owner');
    const tenant = await createUser();
    const property = await createProperty(owner.user);
    const booking = await createBooking(tenant, property, { status: 'pending' });
    expect(
      (await owner.put(`/api/bookings/${booking._id}/status`, { status: 'approved' })).status
    ).toBe(200);
    expect(await statusOf(property)).toBe('Booked');
    expect((await Notification.findOne({ user: tenant._id })).title).toBe('Booking approved');
    expect(
      (await owner.put(`/api/bookings/${booking._id}/status`, { status: 'rejected' })).status
    ).toBe(409);
  });

  it('never approves two stays for the same dates, even at the same moment', async () => {
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user);
    const requests = await Promise.all(
      [1, 2, 3, 4].map(async () =>
        createBooking(await createUser(), property, { status: 'pending' })
      )
    );
    const answers = await Promise.all(
      requests.map(({ _id }) => owner.put(`/api/bookings/${_id}/status`, { status: 'approved' }))
    );
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409, 409, 409]);
    expect(await Booking.countDocuments({ status: 'approved' })).toBe(1);
  });
});

describe('ending a booking', () => {
  it('frees the home when the tenant cancels', async () => {
    const tenant = await signedIn('tenant');
    const property = await createProperty(await createUser('owner'), {
      availabilityStatus: 'Booked',
    });
    const booking = await createBooking(tenant.user, property);
    expect((await tenant.delete(`/api/bookings/${booking._id}`)).status).toBe(400);
    expect((await tenant.put(`/api/bookings/${booking._id}/cancel`)).status).toBe(200);
    expect(await statusOf(property)).toBe('Available');
    expect((await tenant.delete(`/api/bookings/${booking._id}`)).status).toBe(200);
  });

  it('completes a stay after its last day, and leaves the other homes alone', async () => {
    const owner = await createUser('owner');
    const booked = { availabilityStatus: 'Booked' };
    const [over, current, byHand] = await Promise.all([
      createProperty(owner, booked),
      createProperty(owner),
      createProperty(owner, booked),
    ]);
    const tenant = await createUser();
    const ended = await createBooking(tenant, over, { endDate: daysFromNow(-1) });
    await createBooking(tenant, current);

    expect(await settleBookings()).toEqual({ completed: 1 });
    expect((await Booking.findById(ended._id)).status).toBe('completed');
    expect(await Promise.all([over, current, byHand].map(statusOf))).toEqual([
      'Available',
      'Booked',
      'Booked',
    ]);
  });
});

describe('the list of bookings', () => {
  it('holds only what concerns the person asking', async () => {
    const owner = await signedIn('owner');
    const tenant = await signedIn('tenant');
    await createBooking(tenant.user, await createProperty(owner.user));
    await createBooking(await createUser(), await createProperty(await createUser('owner')));

    for (const person of [owner, tenant]) {
      const { body } = await person.get('/api/bookings/my').expect(200);
      expect(body.data.pagination.total).toBe(1);
      expect(body.data.bookings[0].tenant).toEqual({
        _id: String(tenant.user._id),
        name: tenant.user.name,
      });
      expect(body.data.bookings[0].property.images[0]).toMatch(/^\/api\/properties\//);
    }
    expect((await tenant.get('/api/bookings/my?status=nonsense')).status).toBe(400);
  });
});

describe('leaving early', () => {
  const setup = async (fields) => {
    const owner = await signedIn('owner');
    const tenant = await signedIn('tenant');
    const property = await createProperty(owner.user, { availabilityStatus: 'Booked' });
    const booking = await createBooking(tenant.user, property, {
      endDate: daysFromNow(200),
      ...fields,
    });
    return { owner, tenant, property, booking };
  };
  const request = (tenant, booking) =>
    tenant.post('/api/leave-requests', { bookingId: String(booking._id), message: 'New job' });

  it('ends the stay on the day the owner chooses', async () => {
    const { owner, tenant, property, booking } = await setup();
    const { body } = await request(tenant, booking).expect(201);
    expect((await request(tenant, booking)).status).toBe(409);
    const decision = `/api/leave-requests/${body.data.leaveRequest._id}/decision`;
    expect((await tenant.put(decision, { decision: 'approve' })).status).toBe(403);
    expect(
      (await owner.put(decision, { decision: 'approve', condition: 'immediate' })).status
    ).toBe(200);
    expect((await Booking.findById(booking._id)).status).toBe('completed');
    expect(await statusOf(property)).toBe('Available');
  });

  it('never makes a stay longer', async () => {
    const { owner, tenant, booking } = await setup({ endDate: daysFromNow(1) });
    const { body } = await request(tenant, booking).expect(201);
    const { body: decided } = await owner
      .put(`/api/leave-requests/${body.data.leaveRequest._id}/decision`, {
        decision: 'approve',
        condition: 'end_of_next_month',
      })
      .expect(200);
    expect(new Date(decided.data.leaveRequest.effectiveEndDate)).toEqual(booking.endDate);
  });

  it('cancels a stay that has not begun', async () => {
    const { owner, tenant, booking } = await setup({ startDate: daysFromNow(90) });
    const { body } = await request(tenant, booking).expect(201);
    expect(
      (
        await owner.put(`/api/leave-requests/${body.data.leaveRequest._id}/decision`, {
          decision: 'approve',
          condition: 'immediate',
        })
      ).status
    ).toBe(200);
    expect((await Booking.findById(booking._id)).status).toBe('cancelled');
  });

  it('leaves the booking as it was when declined', async () => {
    const { owner, tenant, booking } = await setup();
    const { body } = await request(tenant, booking).expect(201);
    expect(
      (
        await owner.put(`/api/leave-requests/${body.data.leaveRequest._id}/decision`, {
          decision: 'reject',
          note: 'Please stay until June',
        })
      ).status
    ).toBe(200);
    expect((await Booking.findById(booking._id)).endDate).toEqual(booking.endDate);
    const list = await owner.get('/api/leave-requests/my').expect(200);
    expect(list.body.data.leaveRequests[0].tenant.name).toBe(tenant.user.name);
  });
});
