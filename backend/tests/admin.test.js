import request from 'supertest';
import { describe, expect, it } from 'vitest';
import Booking from '../models/Booking.js';
import LeaveRequest from '../models/LeaveRequest.js';
import AccountToken from '../models/AccountToken.js';
import Notification from '../models/Notification.js';
import Property from '../models/Property.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import UserRating from '../models/UserRating.js';
import Viewing from '../models/Viewing.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Agreement from '../models/Agreement.js';
import RentPayment from '../models/RentPayment.js';
import Report from '../models/Report.js';
import SavedSearch from '../models/SavedSearch.js';
import VerificationRequest from '../models/VerificationRequest.js';
import { issueToken } from '../utils/accountTokens.js';
import { createPassphrase, seedDatabase } from '../scripts/seedData.js';
import {
  app,
  createBooking,
  createProperty,
  createUser,
  signedIn,
  visitor,
} from './helpers/app.js';

describe('the admin area', () => {
  it('is closed to everyone else', async () => {
    expect((await request(app).get('/api/admin/stats')).status).toBe(401);
    for (const role of ['tenant', 'owner']) {
      const person = await signedIn(role);
      expect((await person.get('/api/admin/stats')).status).toBe(403);
    }
  });

  it('counts members, bookings and months', async () => {
    const admin = await signedIn('admin');
    const property = await createProperty(await createUser('owner'));
    await createBooking(await createUser(), property, { status: 'pending' });
    const { body } = await admin.get('/api/admin/stats').expect(200);
    expect(body.data.stats).toMatchObject({
      totalUsers: 2,
      totalProperties: 1,
      pendingBookings: 1,
    });
    expect(body.data.bookingsByStatus.pending).toBe(1);
    expect(body.data.trend).toHaveLength(6);
    expect(body.data.trend.at(-1)).toMatchObject({ bookings: 1, members: 2, listings: 1 });
  });

  it('finds people by name, email or phone', async () => {
    const admin = await signedIn('admin');
    await createUser('owner', { name: 'Findable Fatema' });
    await createUser('owner');
    const { body } = await admin.get('/api/admin/owners?search=fatema').expect(200);
    expect(body.data.owners).toHaveLength(1);
    expect(body.data.owners[0].password).toBeUndefined();
  });

  it('can switch an account off and on, but not an administrator', async () => {
    const admin = await signedIn('admin');
    const tenant = await createUser();
    expect((await admin.put(`/api/users/${tenant._id}/status`, { isActive: false })).status).toBe(
      200
    );
    expect((await User.findById(tenant._id)).isActive).toBe(false);
    expect((await admin.put(`/api/users/${tenant._id}/status`, { isActive: 'no' })).status).toBe(
      400
    );
    expect(
      (await admin.put(`/api/users/${admin.user._id}/status`, { isActive: false })).status
    ).toBe(403);
    expect((await admin.delete(`/api/admin/users/${admin.user._id}`)).status).toBe(403);
  });

  it('merges reviews and ratings by date and can remove either', async () => {
    const admin = await signedIn('admin');
    const [owner, tenant] = [await createUser('owner'), await createUser()];
    const property = await createProperty(owner);
    const review = await Review.create({
      tenant: tenant._id,
      property: property._id,
      rating: 1,
      comment: 'Rude words go here',
    });
    await UserRating.create({ rater: owner._id, ratee: tenant._id, context: 'tenant', rating: 4 });
    const { body } = await admin.get('/api/admin/reviews').expect(200);
    expect(body.data.reviews.map((item) => item.type)).toEqual(['user', 'property']);
    expect((await admin.delete(`/api/admin/reviews/${review._id}?type=property`)).status).toBe(200);
    expect((await admin.delete(`/api/admin/reviews/${review._id}?type=property`)).status).toBe(404);
  });
});

describe('deleting a person', () => {
  it('leaves nothing of theirs behind', async () => {
    const admin = await signedIn('admin');
    const [owner, tenant] = [await createUser('owner'), await createUser()];
    const property = await createProperty(owner);
    const booking = await createBooking(tenant, property);
    const [_id, ids] = [owner._id, { owner: owner._id, tenant: tenant._id }];
    await LeaveRequest.create({ booking: booking._id, ...ids });
    await Review.create({ ...ids, property: property._id, rating: 5, comment: 'Very nice indeed' });
    await UserRating.create({ rater: tenant._id, ratee: _id, context: 'owner', rating: 5 });
    await Notification.create({ user: _id, title: 'a', message: 'b' });
    await issueToken(_id, 'confirm');
    await VerificationRequest.create({ owner: _id, note: 'Please call me' });
    await Viewing.create({ owner: _id, property: property._id, startsAt: new Date() });
    const chat = await Conversation.create({ booking: booking._id, ...ids });
    await Message.create({ conversation: chat._id, sender: tenant._id, text: 'Hello' });
    await Report.create({
      conversation: chat._id,
      reporter: tenant._id,
      reported: _id,
      reason: 'Rude',
    });
    await Agreement.create({
      booking: booking._id,
      ownerName: 'a',
      tenantName: 'b',
      home: 'c',
      startDate: booking.startDate,
      endDate: booking.endDate,
      monthlyRent: 1,
    });
    await RentPayment.create({
      booking: booking._id,
      index: 0,
      from: booking.startDate,
      to: booking.endDate,
      amount: 1,
    });
    await SavedSearch.create({ user: _id, name: 'Shops', params: { type: 'Shop' } });
    await User.updateOne(
      { _id: tenant._id },
      {
        favourites: [
          { itemId: _id, itemType: 'owner' },
          { itemId: property._id, itemType: 'property' },
        ],
      }
    );

    expect((await admin.delete(`/api/admin/users/${_id}`)).status).toBe(200);
    const left = await Promise.all(
      [
        Property,
        Booking,
        LeaveRequest,
        Review,
        UserRating,
        Notification,
        AccountToken,
        VerificationRequest,
        SavedSearch,
        Viewing,
        Conversation,
        Message,
        Report,
        RentPayment,
        Agreement,
      ].map((model) => model.countDocuments())
    );
    expect(left).toEqual(left.map(() => 0));
    expect((await User.findById(tenant._id)).favourites).toHaveLength(0);
  });

  it('frees the home a tenant was living in', async () => {
    const admin = await signedIn('admin');
    const tenant = await createUser();
    const property = await createProperty(await createUser('owner'), {
      availabilityStatus: 'Booked',
    });
    await createBooking(tenant, property);
    expect((await admin.delete(`/api/admin/users/${tenant._id}`)).status).toBe(200);
    expect((await Property.findById(property._id)).availabilityStatus).toBe('Available');
  });
});

describe('the demo data', () => {
  it('fills an empty database with accounts that can sign in', async () => {
    const passphrase = createPassphrase();
    const { logins, homes } = await seedDatabase({ passphrase });
    expect(await Property.countDocuments()).toBe(homes);
    const browser = await visitor();
    for (const email of logins) {
      expect((await browser.post('/api/auth/login', { email, password: passphrase })).status).toBe(
        200
      );
    }
    const { body } = await request(app).get('/api/stats').expect(200);
    expect(body.data).toMatchObject({ listings: homes, owners: 3, tenants: 4 });
  });

  it('never touches a database that is in use', async () => {
    await createUser();
    await expect(seedDatabase({ passphrase: createPassphrase() })).rejects.toThrow(
      'nothing was added'
    );
    expect(await User.countDocuments()).toBe(1);
  });
});
