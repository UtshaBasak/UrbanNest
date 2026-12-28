import { describe, expect, it, vi } from 'vitest';
import ContentReport from '../models/ContentReport.js';
import Notification from '../models/Notification.js';
import Property from '../models/Property.js';
import PropertyView from '../models/PropertyView.js';
import Review from '../models/Review.js';
import Watch from '../models/Watch.js';
import { deletePerson } from '../utils/cascadeDelete.js';
import { tellWhoWaits } from '../utils/interest.js';
import { createBooking, createProperty, createUser, signedIn, visitor } from './helpers/app.js';

const REASON = 'The photos are of another place';
const newsOf = async (user, type) => Notification.find({ user: user._id, type }).lean();
const reviewOf = (tenant, property) =>
  Review.create({
    tenant: tenant._id,
    property: property._id,
    rating: 2,
    comment: 'Too loud at night.',
  });

describe('reporting a listing or a review', () => {
  it('reaches the administrators once, however many people report it', async () => {
    const admin = await signedIn('admin');
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user);
    const report = { kind: 'listing', target: String(property._id), reason: REASON };
    const [first, second] = [await signedIn('tenant'), await signedIn('tenant')];
    await first.post('/api/reports', report).expect(201);
    await second.post('/api/reports', report).expect(201);
    await first.post('/api/reports', report).expect(409);
    await owner.post('/api/reports', report).expect(403);
    await (await visitor()).post('/api/reports', report).expect(401);
    expect(await newsOf(admin.user, 'listing_reported')).toHaveLength(1);

    const { body } = await admin.get('/api/admin/content-reports').expect(200);
    expect(body.data.items).toHaveLength(1);
    expect(body.data.items[0]).toMatchObject({
      kind: 'listing',
      count: 2,
      content: { title: 'Bright flat', author: { name: owner.user.name } },
      reports: [{ reason: REASON }, { reason: REASON }],
    });
    expect((await admin.get('/api/admin/stats')).body.data.stats.openReports).toBe(1);
    await first.get('/api/admin/content-reports').expect(403);
  });

  it('can take a listing off the site and tells its owner why', async () => {
    const admin = await signedIn('admin');
    const owner = await createUser('owner');
    const property = await createProperty(owner);
    const tenant = await signedIn('tenant');
    const report = { kind: 'listing', target: String(property._id), reason: REASON };
    await tenant.post('/api/reports', report).expect(201);
    const address = `/api/admin/content-reports/${property._id}`;
    await admin.put(address, { decision: 'remove' }).expect(400);
    await admin.put(address, { decision: 'remove', reason: 'Wrong photos' }).expect(200);
    expect((await Property.findById(property._id)).isActive).toBe(false);
    expect((await newsOf(owner, 'listing_removed'))[0].message).toContain('Wrong photos');
    expect(await ContentReport.countDocuments({ status: 'open' })).toBe(0);
    await admin.put(address, { decision: 'keep' }).expect(404);
    await tenant.post('/api/reports', report).expect(404);
  });

  it('can keep a review, or remove it', async () => {
    const admin = await signedIn('admin');
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user);
    const tenant = await createUser();
    const review = await reviewOf(tenant, property);
    const report = { kind: 'review', target: String(review._id), reason: 'This is an insult' };
    const address = `/api/admin/content-reports/${review._id}`;
    await owner.post('/api/reports', report).expect(201);
    await admin.put(address, { decision: 'keep' }).expect(200);
    expect(await Review.countDocuments()).toBe(1);
    await owner.post('/api/reports', report).expect(201);
    await admin.put(address, { decision: 'remove', reason: 'Insults' }).expect(200);
    expect(await Review.countDocuments()).toBe(0);
    expect(await newsOf(tenant, 'review_removed')).toHaveLength(1);
  });

  it('refuses nonsense, and more than ten a day', async () => {
    const tenant = await signedIn('tenant');
    const owner = await createUser('owner');
    const send = (fields) =>
      tenant.post('/api/reports', { kind: 'listing', reason: REASON, ...fields });
    await send({ target: { $ne: null } }).expect(400);
    await send({ kind: 'person', target: String(owner._id) }).expect(400);
    for (let i = 0; i < 10; i += 1) {
      await send({ target: String((await createProperty(owner))._id) }).expect(201);
    }
    await send({ target: String((await createProperty(owner))._id) }).expect(429);
    expect(await ContentReport.countDocuments()).toBe(10);
  });
});

describe('answering a review', () => {
  it('is for the owner of the listing, and tells the tenant once', async () => {
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user);
    const tenant = await signedIn('tenant');
    const review = await reviewOf(tenant.user, property);
    const address = `/api/reviews/${review._id}/reply`;
    await (await signedIn('owner')).put(address, { text: 'Not mine' }).expect(403);
    await tenant.put(address, { text: 'Me neither' }).expect(403);
    await owner.put(address, { text: ' ' }).expect(400);
    await owner.put(address, { text: 'New windows are in.' }).expect(200);
    await owner.put(address, { text: 'New windows are in now.' }).expect(200);
    expect(await newsOf(tenant.user, 'review_answered')).toHaveLength(1);
    const read = async () =>
      (await tenant.get(`/api/reviews/property/${property._id}`)).body.data.reviews[0].reply;
    expect((await read()).text).toBe('New windows are in now.');
    await owner.delete(address).expect(200);
    expect((await read())?.text).toBeUndefined();
  });
});

describe('interest in a listing', () => {
  const look = (browser, { _id }) => browser.post(`/api/properties/${_id}/view`);

  it('counts each person once a day, and neither the owner nor administrators', async () => {
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user);
    const { updatedAt } = await Property.findById(property._id).lean();
    const tenant = await signedIn('tenant');
    const guest = await visitor();
    for (const browser of [tenant, tenant, guest, guest, owner, await signedIn('admin')]) {
      await look(browser, property).expect(204);
    }
    await tenant
      .post('/api/users/me/favourites', { itemType: 'property', itemId: String(property._id) })
      .expect((res) => expect(res.status).toBeLessThan(300));
    const { body } = await guest.get(`/api/properties/${property._id}`).expect(200);
    expect(body.data.property).toMatchObject({ views: 2, saves: 1, watching: false });
    const stored = await Property.findById(property._id).lean();
    expect(stored.updatedAt).toEqual(updatedAt);
    expect(JSON.stringify(await PropertyView.find().lean())).not.toContain(String(tenant.user._id));
  });

  it('tells people who saved it about a lower rent, but not twice', async () => {
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user, { price: 30000 });
    const tenant = await createUser('tenant', {
      favourites: [{ itemType: 'property', itemId: property._id }],
    });
    const news = () => newsOf(tenant, 'rent_lowered');
    const setPrice = (price) => owner.put(`/api/properties/${property._id}`, { price }).expect(200);
    await setPrice(28000);
    await vi.waitFor(async () => expect(await news()).toHaveLength(1));
    expect((await news())[0].params).toMatchObject({ price: 28000, before: 30000 });
    await setPrice(40000);
    await setPrice(29000);
    await setPrice(27000);
    await vi.waitFor(async () => expect(await news()).toHaveLength(2));
    expect((await news()).map(({ params }) => params.price).sort()).toEqual([27000, 28000]);
  });

  it('tells people who wait when it is free, once', async () => {
    const owner = await createUser('owner');
    const property = await createProperty(owner, { availabilityStatus: 'Booked' });
    const tenant = await signedIn('tenant');
    const address = `/api/properties/${property._id}/watch`;
    await tenant.put(address).expect(200);
    await tenant.put(address).expect(200);
    const read = async () =>
      (await tenant.get(`/api/properties/${property._id}`)).body.data.property.watching;
    expect(await read()).toBe(true);
    await tenant.delete(address).expect(200);
    expect(await read()).toBe(false);
    await tenant.put(address).expect(200);

    await tellWhoWaits();
    expect(await newsOf(tenant.user, 'home_free')).toHaveLength(0);
    await Property.updateOne({ _id: property._id }, { availabilityStatus: 'Available' });
    await Promise.all([tellWhoWaits(), tellWhoWaits()]);
    expect(await newsOf(tenant.user, 'home_free')).toHaveLength(1);
    expect(await Watch.countDocuments()).toBe(0);
    await tenant.put(address).expect(409);
  });

  it('is erased with the listing and the people', async () => {
    const owner = await createUser('owner');
    const property = await createProperty(owner, { availabilityStatus: 'Booked' });
    const tenant = await signedIn('tenant');
    await createBooking(tenant.user, property);
    const review = await reviewOf(tenant.user, property);
    await tenant.put(`/api/properties/${property._id}/watch`).expect(200);
    await look(tenant, property).expect(204);
    const other = await signedIn('tenant');
    await other
      .post('/api/reports', { kind: 'review', target: String(review._id), reason: REASON })
      .expect(201);
    await deletePerson(owner._id);
    for (const Model of [ContentReport, PropertyView, Review, Watch]) {
      expect(await Model.countDocuments()).toBe(0);
    }
  });
});
