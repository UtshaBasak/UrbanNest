import request from 'supertest';
import { describe, expect, it } from 'vitest';
import Notification from '../models/Notification.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import {
  PIXEL,
  app,
  createBooking,
  createProperty,
  createUser,
  daysFromNow,
  signedIn,
} from './helpers/app.js';

describe('contact details', () => {
  it('are never in the directory or the search', async () => {
    await createUser('tenant', { name: 'Hidden Harun', email: 'harun@example.com' });
    const directory = await request(app).get('/api/users?role=tenant').expect(200);
    const found = await request(app).get('/api/users/search?q=harun').expect(200);
    const byEmail = await request(app).get('/api/users/search?q=example.com').expect(200);
    expect(directory.body.data.users).toHaveLength(1);
    expect(found.body.data.users).toHaveLength(1);
    expect(byEmail.body.data.users).toHaveLength(0);
    expect(JSON.stringify([directory.body, found.body])).not.toMatch(/example\.com|\+880/);
  });

  it("show a tenant's only to an owner they finished a stay with", async () => {
    const owner = await signedIn('owner');
    const tenant = await createUser('tenant');
    const booking = await createBooking(tenant, await createProperty(owner.user));
    const profile = `/api/users/${tenant._id}`;

    expect((await request(app).get(profile)).body.data.user.email).toBeUndefined();
    expect((await owner.get(profile)).body.data.user.phone).toBeUndefined();
    await booking.updateOne({ status: 'completed' });
    expect((await owner.get(profile)).body.data.user.phone).toBe(tenant.phone);
    expect((await (await signedIn('owner')).get(profile)).body.data.user.phone).toBeUndefined();
  });

  it("show an owner's to everyone", async () => {
    const owner = await createUser('owner');
    const { body } = await request(app).get(`/api/users/${owner._id}`).expect(200);
    expect(body.data.user.email).toBe(owner.email);
  });
});

describe('profiles', () => {
  it('can be edited by their owner, picture included', async () => {
    const tenant = await signedIn('tenant');
    const { body } = await tenant
      .put('/api/auth/me', { name: 'New Name', profileImage: PIXEL })
      .expect(200);
    expect(body.data.user).toMatchObject({ name: 'New Name', id: String(tenant.user._id) });
    const picture = await request(app).get(body.data.user.profileImage).expect(200);
    expect(picture.headers['content-type']).toBe('image/png');
  });

  it('cannot be edited by others, and no one can become an administrator', async () => {
    const tenant = await signedIn('tenant');
    const other = await createUser();
    expect((await tenant.put(`/api/users/${other._id}`, { name: 'Taken Over' })).status).toBe(403);
    expect((await tenant.put(`/api/users/${tenant.user._id}`, { role: 'admin' })).status).toBe(400);
  });

  it('keep an owner with live listings as an owner', async () => {
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user);
    const me = `/api/users/${owner.user._id}`;
    expect((await owner.put(me, { role: 'tenant' })).status).toBe(409);
    await property.updateOne({ isActive: false });
    expect((await owner.put(me, { role: 'tenant' })).status).toBe(200);
  });
});

describe('favourites', () => {
  it('hold each item once and can be removed', async () => {
    const tenant = await signedIn('tenant');
    const owner = await createUser('owner');
    const property = await createProperty(owner);
    const saveHome = { itemType: 'property', itemId: String(property._id) };
    expect((await tenant.post('/api/users/me/favourites', saveHome)).status).toBe(201);
    expect((await tenant.post('/api/users/me/favourites', saveHome)).status).toBe(201);
    expect(
      (
        await tenant.post('/api/users/me/favourites', {
          itemType: 'owner',
          itemId: String(owner._id),
        })
      ).status
    ).toBe(201);

    const { body } = await tenant.get('/api/users/me/favourites').expect(200);
    expect(body.data.favourites.map((item) => item.itemType)).toEqual(['property', 'owner']);
    expect((await tenant.delete(`/api/users/me/favourites/property/${property._id}`)).status).toBe(
      200
    );
    expect((await User.findById(tenant.user._id)).favourites).toHaveLength(1);
  });

  it('are for tenants', async () => {
    const owner = await signedIn('owner');
    expect((await owner.get('/api/users/me/favourites')).status).toBe(403);
  });
});

describe('reviews of homes', () => {
  const comment = 'A calm and tidy place to live.';

  it('need a stay that has begun, and are given once', async () => {
    const tenant = await signedIn('tenant');
    const owner = await createUser('owner');
    const property = await createProperty(owner);
    const review = { property: String(property._id), rating: 4, comment };
    expect((await tenant.post('/api/reviews', review)).status).toBe(403);
    const booking = await createBooking(tenant.user, property, { startDate: daysFromNow(3) });
    expect((await tenant.post('/api/reviews', review)).status).toBe(403);
    await booking.updateOne({ startDate: daysFromNow(-3) });
    expect((await tenant.post('/api/reviews', review)).status).toBe(201);
    expect((await tenant.post('/api/reviews', review)).status).toBe(409);
    expect(await Notification.countDocuments({ user: owner._id })).toBe(1);

    const { body } = await request(app).get(`/api/reviews/property/${property._id}`).expect(200);
    expect(body.data.stats).toEqual({
      averageRating: 4,
      totalReviews: 1,
      spread: { 5: 0, 4: 1, 3: 0, 2: 0, 1: 0 },
    });
  });

  it('are changed and removed by their author only', async () => {
    const author = await signedIn('tenant');
    const property = await createProperty(await createUser('owner'));
    const { _id } = await Review.create({
      tenant: author.user._id,
      property: property._id,
      rating: 2,
      comment,
    });
    const other = await signedIn('tenant');
    expect((await other.put(`/api/reviews/${_id}`, { rating: 1, comment })).status).toBe(403);
    expect((await other.delete(`/api/reviews/${_id}`)).status).toBe(403);
    expect((await author.put(`/api/reviews/${_id}`, { rating: 5, comment })).status).toBe(200);
    expect((await author.delete(`/api/reviews/${_id}`)).status).toBe(200);
  });
});

describe('ratings of people', () => {
  it('need a booking between the two, and can be changed', async () => {
    const tenant = await signedIn('tenant');
    const owner = await createUser('owner');
    const rate = (rating) =>
      tenant.post('/api/ratings', { rateeId: String(owner._id), context: 'owner', rating });
    expect((await rate(5)).status).toBe(403);
    await createBooking(tenant.user, await createProperty(owner));
    expect((await rate(5)).status).toBe(201);
    expect((await rate(3)).status).toBe(200);
    expect((await rate(9)).status).toBe(400);
    const { body } = await request(app).get(`/api/ratings/${owner._id}/summary`).expect(200);
    expect(body.data.summary.owner).toEqual({ avg: 3, count: 1 });
  });
});

describe('notifications', () => {
  it('can be read and removed only by the person they are for', async () => {
    const tenant = await signedIn('tenant');
    const add = (user) => Notification.create({ user: user._id, title: 'Hi', message: 'There' });
    const mine = await add(tenant.user);
    const other = await add(await createUser());
    expect((await tenant.put(`/api/notifications/${other._id}/read`)).status).toBe(404);
    expect((await tenant.delete(`/api/notifications/${other._id}`)).status).toBe(404);
    expect((await tenant.get('/api/notifications/my')).body.data.unread).toBe(1);
    expect((await tenant.put(`/api/notifications/${mine._id}/read`)).status).toBe(200);
    expect((await tenant.get('/api/notifications/my')).body.data.unread).toBe(0);
    expect((await tenant.put('/api/notifications/unread-all')).status).toBe(200);
    expect((await tenant.delete(`/api/notifications/${mine._id}`)).status).toBe(200);
  });
});
