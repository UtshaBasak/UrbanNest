import { describe, expect, it } from 'vitest';
import Booking from '../models/Booking.js';
import Notification from '../models/Notification.js';
import { rentPeriods, sendRentReminders } from '../utils/rent.js';
import { createBooking, createProperty, daysFromNow, signedIn } from './helpers/app.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const scene = async (fields) => {
  const [owner, tenant] = [await signedIn('owner'), await signedIn('tenant')];
  const home = await createProperty(owner.user, { title: 'ধানমন্ডির ফ্ল্যাট' });
  const booking = await createBooking(tenant.user, home, {
    startDate: daysFromNow(-40),
    endDate: daysFromNow(35),
    monthlyRent: 30000,
    totalAmount: 75000,
    ...fields,
  });
  const address = `/api/rent/${booking._id}`;
  const read = async (person) => (await person.get(address).expect(200)).body.data;
  return { owner, tenant, home, booking, address, read };
};
const newsOf = async ({ user }) =>
  (await Notification.find({ user: user._id }).sort({ createdAt: 1 }).lean()).map(
    ({ type }) => type
  );

describe('the periods of a stay', () => {
  const startDate = new Date('2026-01-01T00:00:00Z');
  const stay = (days, fields) => ({
    startDate,
    endDate: new Date(startDate.getTime() + days * DAY_MS),
    ...fields,
  });

  it('are thirty days each, and the last one is charged by the day', () => {
    const periods = rentPeriods(stay(75, { monthlyRent: 30000 }));
    expect(periods.map(({ amount }) => amount)).toEqual([30000, 30000, 15000]);
    expect(periods[1].from).toEqual(periods[0].to);
  });

  it('work for a booking from before the rent was stored', () => {
    const periods = rentPeriods(stay(45, { totalAmount: 45000 }));
    expect(periods.map(({ amount }) => amount)).toEqual([30000, 15000]);
  });
});

describe('recording rent', () => {
  it('takes the owner and then the tenant, and gives a receipt', async () => {
    const { owner, tenant, address, read } = await scene();
    expect(await read(tenant)).toMatchObject({ monthlyRent: 30000, paid: 0, open: 75000 });
    const paid = `${address}/0/paid`;
    await tenant.put(paid, { method: 'cash' }).expect(403);
    await tenant.put(`${address}/0/confirm`).expect(409);
    await owner.put(paid, { method: 'gold' }).expect(400);
    await owner.put(paid, { method: 'cash', paidOn: daysFromNow(2) }).expect(400);
    await owner.put(`${address}/9/paid`, { method: 'cash' }).expect(404);
    await owner.put(paid, { method: 'bkash', note: 'ধন্যবাদ' }).expect(200);
    await owner.get(`${address}/0/receipt`).expect(409);
    await owner.put(`${address}/0/confirm`).expect(403);

    await tenant.put(`${address}/0/confirm`).expect(200);
    await owner.put(paid, { method: 'cash' }).expect(409);
    await owner.delete(paid).expect(409);
    expect(await read(owner)).toMatchObject({ paid: 30000, open: 45000 });
    expect(await newsOf(tenant)).toEqual(['rent_paid']);
    expect(await newsOf(owner)).toEqual(['rent_confirmed']);

    for (const language of ['en', 'bn']) {
      const receipt = await tenant.get(`${address}/0/receipt?language=${language}`).expect(200);
      expect(receipt.headers['content-type']).toBe('application/pdf');
      expect(receipt.headers['content-disposition']).toMatch(/^attachment; filename="urbannest-/);
      expect(receipt.body.subarray(0, 5).toString()).toBe('%PDF-');
    }
  });

  it('can be undone until the tenant confirms', async () => {
    const { owner, address, read } = await scene();
    await owner.put(`${address}/1/paid`, { method: 'cash', amount: 25000 }).expect(200);
    expect((await read(owner)).periods[1]).toMatchObject({ status: 'paid', amount: 25000 });
    await owner.delete(`${address}/1/paid`).expect(200);
    expect((await read(owner)).periods[1]).toMatchObject({ status: 'due', amount: 30000 });
  });

  it('is between the two of them, for a stay that was approved', async () => {
    const { address } = await scene();
    expect((await (await signedIn('owner')).get(address)).status).toBe(404);
    const waiting = await scene({ status: 'pending' });
    expect((await waiting.owner.get(waiting.address)).status).toBe(400);
  });

  it('keeps what was paid when the stay is shortened', async () => {
    const { owner, booking, address, read } = await scene();
    await owner.put(`${address}/2/paid`, { method: 'bank' }).expect(200);
    await Booking.updateOne({ _id: booking._id }, { endDate: daysFromNow(-20) });
    const { periods } = await read(owner);
    expect(periods.map(({ index, status }) => [index, status])).toEqual([
      [0, 'due'],
      [2, 'paid'],
    ]);
  });
});

describe('reminders', () => {
  it('go to the tenant once, and only for rent that is about to be due', async () => {
    // Periods begin 58 and 28 days ago, and in two days
    const { owner, tenant } = await scene({ startDate: daysFromNow(-58) });
    const later = await scene({ startDate: daysFromNow(-50) });
    await Promise.all([sendRentReminders(), sendRentReminders()]);
    await sendRentReminders();
    expect(await newsOf(tenant)).toEqual(['rent_due']);
    expect(await newsOf(owner)).toEqual([]);
    expect(await newsOf(later.tenant)).toEqual([]);
  });

  it('are not sent for rent that is already marked as paid', async () => {
    const { owner, tenant, address } = await scene({ startDate: daysFromNow(-58) });
    await owner.put(`${address}/2/paid`, { method: 'cash' }).expect(200);
    await sendRentReminders();
    expect(await newsOf(tenant)).toEqual(['rent_paid']);
  });
});
