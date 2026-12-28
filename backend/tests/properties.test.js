import request from 'supertest';
import { describe, expect, it } from 'vitest';
import Property from '../models/Property.js';
import {
  PIXEL,
  app,
  createBooking,
  createProperty,
  createUser,
  daysFromNow,
  signedIn,
} from './helpers/app.js';

const listing = {
  title: 'Garden flat',
  description: 'Ground floor, with a small garden.',
  location: 'Lalmatia, Dhaka',
  price: 25000,
  type: 'Apartment',
  images: [PIXEL],
};
const search = async (query) => {
  const { body } = await request(app).get('/api/properties').query(query).expect(200);
  return body.data.properties.map((property) => property.title);
};

describe('publishing a listing', () => {
  it('is for owners', async () => {
    const tenant = await signedIn('tenant');
    expect((await tenant.post('/api/properties', listing)).status).toBe(403);
    const owner = await signedIn('owner');
    const { body } = await owner.post('/api/properties', listing).expect(201);
    expect(body.data.property.propertyId).toMatch(/^[A-Z0-9]{8}$/);
  });

  it('ignores fields the server controls', async () => {
    const owner = await signedIn('owner');
    const other = await createUser('owner');
    const { body } = await owner
      .post('/api/properties', { ...listing, owner: other._id, propertyId: 'MINE' })
      .expect(201);
    expect(body.data.property.owner._id).toBe(String(owner.user._id));
    expect(body.data.property.propertyId).not.toBe('MINE');
  });

  it.each([
    ['no photo', { images: [] }],
    ['a script for a photo', { images: ['data:image/svg+xml;base64,PHN2Zy8+'] }],
    ['a page for a photo', { images: ['javascript:alert(1)'] }],
    ['a negative rent', { price: -1 }],
    ['an unknown type', { type: 'Castle' }],
  ])('refuses %s', async (_name, change) => {
    const owner = await signedIn('owner');
    expect((await owner.post('/api/properties', { ...listing, ...change })).status).toBe(400);
  });
});

describe('photos', () => {
  it('are sent as addresses, and served as files that can be cached', async () => {
    const property = await createProperty(await createUser('owner'));
    const { body } = await request(app).get('/api/properties').expect(200);
    const [address] = body.data.properties[0].images;
    expect(address).toMatch(new RegExp(`^/api/properties/${property._id}/images/0\\?v=\\d+$`));

    const photo = await request(app).get(address).expect(200);
    expect(photo.headers['content-type']).toBe('image/png');
    expect(photo.headers['cache-control']).toContain('immutable');
    expect(photo.body.toString('base64')).toBe(PIXEL.split(',')[1]);
  });

  it('never serves a stored SVG or a photo of a removed listing', async () => {
    const owner = await createUser('owner');
    const svg = await createProperty(owner, { images: ['data:image/svg+xml;base64,PHN2Zy8+'] });
    const removed = await createProperty(owner, { isActive: false });
    expect((await request(app).get(`/api/properties/${svg._id}/images/0`)).status).toBe(404);
    expect((await request(app).get(`/api/properties/${removed._id}/images/0`)).status).toBe(404);
    expect((await request(app).get(`/api/properties/${svg._id}/images/9`)).status).toBe(404);
  });

  it('survive an edit that sends back their addresses in a new order', async () => {
    const owner = await signedIn('owner');
    const hosted = 'https://images.example/front.jpg';
    const property = await createProperty(owner.user, { images: [PIXEL, hosted] });
    const { body } = await owner.get(`/api/properties/${property._id}`).expect(200);
    const images = [...body.data.property.images].reverse();
    expect((await owner.put(`/api/properties/${property._id}`, { images })).status).toBe(200);
    expect([...(await Property.findById(property._id)).images]).toEqual([hosted, PIXEL]);
  });

  it('cannot be borrowed from another listing', async () => {
    const owner = await signedIn('owner');
    const mine = await createProperty(owner.user);
    const other = await createProperty(await createUser('owner'));
    const images = [`/api/properties/${other._id}/images/0?v=1`];
    expect((await owner.put(`/api/properties/${mine._id}`, { images })).status).toBe(400);
    expect(
      (
        await owner.put(`/api/properties/${mine._id}`, {
          images: [`/api/properties/${mine._id}/images/7`],
        })
      ).status
    ).toBe(400);
  });
});

describe('searching', () => {
  it('filters by text, area, price, bedrooms, type and status', async () => {
    const owner = await createUser('owner');
    await createProperty(owner, { title: 'Small', price: 10000, bedrooms: 1 });
    await createProperty(owner, {
      title: 'Large',
      price: 90000,
      bedrooms: 5,
      type: 'House',
      location: 'Uttara, Dhaka',
    });
    await createProperty(owner, { title: 'Hidden', isActive: false });

    expect(await search({ search: 'small' })).toEqual(['Small']);
    expect(await search({ location: 'uttara' })).toEqual(['Large']);
    expect(await search({ minPrice: '20000' })).toEqual(['Large']);
    expect(await search({ minBedrooms: '3' })).toEqual(['Large']);
    expect(await search({ type: 'House' })).toEqual(['Large']);
    expect(await search({ sortBy: 'price', sortOrder: 'asc' })).toEqual(['Small', 'Large']);
    expect(await search({ search: '.*' })).toEqual([]);
    expect((await request(app).get('/api/properties').query({ type: 'Castle' })).status).toBe(400);
  });

  it('counts listings by area and type', async () => {
    const owner = await createUser('owner');
    await createProperty(owner);
    await createProperty(owner, { location: ' Dhanmondi, Dhaka ' });
    const { body } = await request(app).get('/api/properties/facets').expect(200);
    expect(body.data.areas).toEqual([{ name: 'Dhanmondi, Dhaka', count: 2 }]);
    expect(body.data.types).toEqual([{ name: 'Apartment', count: 2 }]);
  });
});

describe('a listing page', () => {
  it('shows which dates are taken, and by whom only to its owner', async () => {
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user);
    await createBooking(await createUser('tenant', { name: 'Private Person' }), property);

    const everyone = await request(app).get(`/api/properties/${property._id}`).expect(200);
    expect(everyone.body.data.property.bookedPeriods).toHaveLength(1);
    expect(JSON.stringify(everyone.body)).not.toContain('Private Person');
    const mine = await owner.get(`/api/properties/${property._id}`).expect(200);
    expect(mine.body.data.property.currentTenant.name).toBe('Private Person');
  });

  it('can be found by its public ID, and is gone once removed', async () => {
    const property = await createProperty(await createUser('owner'), { propertyId: 'ABCD1234' });
    expect((await request(app).get('/api/properties/property-id/abcd1234')).status).toBe(200);
    await Property.updateOne({ _id: property._id }, { isActive: false });
    expect((await request(app).get(`/api/properties/${property._id}`)).status).toBe(404);
    expect((await request(app).get('/api/properties/not-an-id')).status).toBe(400);
  });
});

describe('managing a listing', () => {
  it('is for its owner and administrators', async () => {
    const property = await createProperty(await createUser('owner'));
    const stranger = await signedIn('owner');
    expect((await stranger.put(`/api/properties/${property._id}`, { price: 1 })).status).toBe(403);
    expect((await stranger.delete(`/api/properties/${property._id}`)).status).toBe(403);
    const admin = await signedIn('admin');
    expect((await admin.put(`/api/properties/${property._id}`, { price: 31000 })).status).toBe(200);
  });

  it('cannot remove a home someone is living in', async () => {
    const owner = await signedIn('owner');
    const property = await createProperty(owner.user);
    const booking = await createBooking(await createUser(), property);
    expect((await owner.delete(`/api/properties/${property._id}`)).status).toBe(409);
    await booking.updateOne({ status: 'completed' });
    expect((await owner.delete(`/api/properties/${property._id}`)).status).toBe(200);
  });
});

describe('recommendations', () => {
  it('ranks reviewed homes and suggests ones like those a tenant booked', async () => {
    const owner = await createUser('owner');
    const lived = await createProperty(owner, { title: 'Lived in' });
    await createProperty(owner, { title: 'Elsewhere', type: 'Shop', location: 'Sylhet' });
    await createProperty(owner, { title: 'Alike' });
    const tenant = await signedIn('tenant');
    await createBooking(tenant.user, lived, { startDate: daysFromNow(-2) });
    expect(
      (
        await tenant.post('/api/reviews', {
          property: String(lived._id),
          rating: 5,
          comment: 'Lovely place to live.',
        })
      ).status
    ).toBe(201);

    const top = await request(app).get('/api/properties/top-rated').expect(200);
    expect(top.body.data.properties.map((p) => p.title)).toEqual(['Lived in']);
    const suggested = await tenant.get('/api/properties/suggested').expect(200);
    expect(suggested.body.data.map((p) => p.title)).toEqual(['Alike', 'Elsewhere']);
  });
});

describe('the map', () => {
  it('finds homes in an area, and leaves out the ones without a place', async () => {
    const owner = await createUser('owner');
    const dhaka = { latitude: 23.75, longitude: 90.37 };
    await createProperty(owner, { title: 'In Dhaka', ...dhaka });
    await createProperty(owner, { title: 'Dear one', ...dhaka, price: 90000 });
    await createProperty(owner, { title: 'In Sylhet', latitude: 24.9, longitude: 91.87 });
    await createProperty(owner, { title: 'Somewhere' });
    const find = async (query) =>
      (await request(app).get(`/api/properties${query}`).expect(200)).body.data.properties
        .map(({ title }) => title)
        .sort();

    expect(await find('/map')).toEqual(['Dear one', 'In Dhaka', 'In Sylhet']);
    expect(await find('/map?area=23,90,24,91&maxPrice=50000')).toEqual(['In Dhaka']);
    expect(await find('?area=24,91,25,92')).toEqual(['In Sylhet']);
    for (const area of ['1,2,3', 'a,b,c,d', '1,2,3,4,5']) {
      expect((await request(app).get(`/api/properties/map?area=${area}`)).status).toBe(400);
    }
  });
});
