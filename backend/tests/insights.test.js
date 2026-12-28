import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import logger from '../config/logger.js';
import PropertyView from '../models/PropertyView.js';
import SearchLog from '../models/SearchLog.js';
import { areaName } from '../utils/areas.js';
import {
  app,
  createBooking,
  createProperty,
  createUser,
  daysFromNow,
  signedIn,
  visitor,
} from './helpers/app.js';

const search = (browser, text) => browser.post('/api/searches', { text });

describe('insights', () => {
  it('are for administrators only', async () => {
    const { status } = await (await signedIn('owner')).get('/api/admin/insights');
    expect(status).toBe(403);
  });

  it('show what people look at and look for, against the period before', async () => {
    const admin = await signedIn('admin');
    const owner = await createUser('owner');
    const flat = await createProperty(owner, { title: 'Lake flat' });
    const shop = await createProperty(owner, {
      type: 'Shop',
      location: 'Road 5, মিরপুর',
      price: 9000,
    });
    const [guest, tenant] = [await visitor(), await signedIn('tenant')];
    await guest.post(`/api/properties/${flat._id}/view`).expect(204);
    await tenant.post(`/api/properties/${flat._id}/view`).expect(204);
    await tenant.post(`/api/properties/${shop._id}/view`).expect(204);
    await PropertyView.create({ key: 'old', property: flat._id, createdAt: daysFromNow(-10) });
    await createBooking(tenant.user, flat);
    for (const browser of [guest, tenant, tenant, admin])
      await search(browser, ' Dhanmondi ').expect(204);
    await search(guest, 'penthouse').expect(204);
    await search(guest, 'a').expect(400);
    await search(guest, { $ne: '' }).expect(400);
    expect(JSON.stringify(await SearchLog.find().lean())).not.toContain(String(tenant.user._id));

    const { data } = (await admin.get('/api/admin/insights?days=7').expect(200)).body;
    expect(data.totals.views).toEqual({ now: 3, before: 1 });
    expect(data.totals.searches).toEqual({ now: 3, before: 0 });
    expect(data.listings[0]).toMatchObject({ title: 'Lake flat', views: 2, bookings: 1 });
    expect(data.areas.map(({ name, views }) => [name, views])).toEqual([
      ['Dhanmondi', 2],
      ['Mirpur', 1],
    ]);
    expect(data.types[1]).toMatchObject({ name: 'Shop', averageRent: 9000 });
    expect(data.searches[0]).toEqual({ text: 'dhanmondi', count: 2, found: 1 });
    expect(data.missing).toEqual([{ text: 'penthouse', count: 1, found: 0 }]);
    const long = (await admin.get('/api/admin/insights?days=90')).body.data;
    expect(long.totals.views).toEqual({ now: 4, before: null });
  });

  it('find the area in an address', () => {
    expect(areaName('House 3, Road 104, Gulshan, Dhaka')).toBe('Gulshan');
    expect(areaName('ঢাকা')).toBe('Dhaka');
    expect(areaName('Bandarban town, Hill road')).toBe('Bandarban town');
    expect(areaName()).toBe('');
  });
});

describe('knowing what broke', () => {
  it('gives every answer an id', async () => {
    const { headers } = await request(app).get('/api/stats');
    expect(headers['x-request-id']).toMatch(/^[\w-]{36}$/);
  });

  it('writes errors of browsers to the log, without secrets', async () => {
    const lines = [];
    const child = { warn: (line) => lines.push(line), info() {}, error() {} };
    vi.spyOn(logger, 'child').mockReturnValue({
      ...child,
      child: () => child,
      bindings: () => ({}),
    });
    const browser = await visitor();
    await browser
      .post('/api/client-errors', {
        message: `x is undefined for tara@example.com ${'a'.repeat(500)}`,
        stack: `at https://nest.example/reset-password#${'s'.repeat(43)}:1:2`,
        page: '/reset-password?x=1',
      })
      .expect(204);
    vi.restoreAllMocks();
    const [{ clientError }] = lines.filter((line) => line.clientError);
    expect(clientError.message).toBe('x is undefined for [address] [code]');
    expect(clientError.stack).toBe('at https://nest.example/reset-password:1:2');
    expect(clientError.page).toBe('/reset-password');
  });
});
