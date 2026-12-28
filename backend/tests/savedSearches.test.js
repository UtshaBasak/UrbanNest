import { describe, expect, it, vi } from 'vitest';
import Notification from '../models/Notification.js';
import SavedSearch from '../models/SavedSearch.js';
import { PIXEL, signedIn } from './helpers/app.js';

const listing = {
  title: 'Garden flat',
  description: 'Ground floor, with a small garden.',
  location: 'Lalmatia, Dhaka',
  price: 25000,
  type: 'Apartment',
  images: [PIXEL],
};
const save = (tenant, params, name = 'My search') =>
  tenant.post('/api/saved-searches', { name, params });
const newsOf = ({ user }) => Notification.find({ user: user._id }).lean();

describe('saving a search', () => {
  it('keeps the filters of the search page, once', async () => {
    const tenant = await signedIn('tenant');
    const params = { search: ' Mirpur ', maxPrice: '30000', page: '3', $where: 'x' };
    await save(tenant, params).expect(201);
    await save(tenant, params).expect(409);
    const { body } = await tenant.get('/api/saved-searches').expect(200);
    expect(body.data.searches).toHaveLength(1);
    expect(body.data.searches[0].params).toEqual({ search: 'Mirpur', maxPrice: '30000' });
  });

  it('refuses nothing, nonsense, and more than twenty', async () => {
    const tenant = await signedIn('tenant');
    await save(tenant, {}).expect(400);
    await save(tenant, { type: 'Castle' }).expect(400);
    await save(tenant, { search: { $gt: '' } }).expect(400);
    await SavedSearch.insertMany(
      Array.from({ length: 20 }, (_, i) => ({
        user: tenant.user._id,
        name: `${i}`,
        params: { minPrice: `${i}` },
      }))
    );
    expect((await save(tenant, { type: 'Shop' })).status).toBe(409);
    expect((await save(await signedIn('owner'), { type: 'Shop' })).status).toBe(403);
  });

  it('can only be changed by the person it belongs to', async () => {
    const [tenant, other] = [await signedIn('tenant'), await signedIn('tenant')];
    const { body } = await save(tenant, { type: 'Shop' });
    const address = `/api/saved-searches/${body.data.search._id}`;
    await other.put(address, { paused: true }).expect(404);
    await other.delete(address).expect(404);
    await tenant.put(address, { paused: 'yes' }).expect(400);
    await tenant.delete(address).expect(200);
    expect(await SavedSearch.countDocuments()).toBe(0);
  });
});

it('a new listing is announced once to each person whose search finds it', async () => {
  const [match, tooCheap, paused, area] = [
    await signedIn('tenant'),
    await signedIn('tenant'),
    await signedIn('tenant'),
    await signedIn('tenant'),
  ];
  await save(match, { search: 'লালমাটিয়া' }, 'Lalmatia').expect(201);
  await save(match, { maxPrice: '30000' }).expect(201);
  await save(tooCheap, { maxPrice: '20000' }).expect(201);
  await save(area, { area: '23.7,90.3,23.8,90.4' }).expect(201);
  const { body } = await save(paused, { type: 'Apartment' });
  await paused.put(`/api/saved-searches/${body.data.search._id}`, { paused: true }).expect(200);

  const owner = await signedIn('owner');
  const place = { latitude: 23.75, longitude: 90.37 };
  await owner.post('/api/properties', { ...listing, ...place }).expect(201);
  await vi.waitFor(async () => {
    expect(await newsOf(match)).toHaveLength(1);
    expect(await newsOf(area)).toHaveLength(1);
  });
  expect((await newsOf(match))[0].message).toBe(
    'Garden flat, ৳25,000 a month, matches your search “Lalmatia”.'
  );
  expect(await newsOf(tooCheap)).toHaveLength(0);
  expect(await newsOf(paused)).toHaveLength(0);
});
