import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import bn from '../i18n/bn.js';
import { translate } from '../i18n/index.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { NOTICE_TEXTS } from '../utils/notices.js';
import { app, createProperty, createUser, daysFromNow, signedIn, visitor } from './helpers/app.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const FOLDERS = ['config', 'controllers', 'middleware', 'models', 'routes', 'utils'];
const CALLS =
  /\b(?:withMessage|badRequest|conflict|forbidden|notFound|HttpError|invalidate|checkOwnership|say)\(\s*(?:\d+,\s*|'\w+',\s*|\w+,\s*)?'([^']+)'/g;

const sent = () => {
  const found = new Set(NOTICE_TEXTS);
  for (const folder of FOLDERS) {
    for (const file of fs.readdirSync(path.join(ROOT, folder))) {
      const code = fs.readFileSync(path.join(ROOT, folder, file), 'utf8');
      for (const [, text] of code.matchAll(CALLS)) found.add(text);
    }
  }
  return found;
};
const marks = (text) => (text.match(/\{\w+\}/g) || []).sort().join();
const inBangla = (request) => request.set('Accept-Language', 'bn');

describe('Bangla', () => {
  it('covers every message, with the same placeholders', () => {
    expect([...sent()].filter((text) => !(text in bn))).toEqual([]);
    expect(Object.entries(bn).filter(([from, to]) => marks(from) !== marks(to))).toEqual([]);
  });

  it('writes dates and numbers its own way', () => {
    const params = { name: 'Mitu', home: '$& flat', start: new Date('2026-01-05T06:00:00Z') };
    expect(translate('en', '{name}: {home}, {start}', params)).toBe('Mitu: $& flat, 5 Jan 2026');
    expect(translate('bn', '{name}: {home}, {start}', params)).toContain('২০২৬');
  });

  it('is used for errors when the browser asks for it', async () => {
    const guest = await visitor();
    const { body } = await inBangla(guest.post('/api/auth/login', { email: 'no', password: 'x' }));
    expect(body.message).toBe(bn['Please enter a valid email']);
    expect(body.errors[0].msg).toBe(bn['Please enter a valid email']);
    const missing = await inBangla(guest.get('/api/properties/65f000000000000000000000'));
    expect(missing.body.message).toBe('প্রপার্টি পাওয়া যায়নি');
    const other = await guest.get('/api/notifications/my').set('Accept-Language', 'fr');
    expect(other.body.message).toBe('Please sign in to continue');
  });

  it('is used for notifications, also ones sent before the switch', async () => {
    const owner = await signedIn('owner');
    const home = await createProperty(owner.user);
    const tenant = await signedIn('tenant');
    await tenant
      .post('/api/bookings', {
        property: home._id,
        startDate: daysFromNow(3),
        endDate: daysFromNow(9),
      })
      .expect(201);
    await Notification.create({ user: owner.user._id, title: 'Old one', message: 'As it was' });

    const titles = async (request) =>
      (await request).body.data.notifications.map((item) => item.title).sort();
    expect(await titles(owner.get('/api/notifications/my'))).toEqual([
      'New booking request',
      'Old one',
    ]);
    expect(await titles(inBangla(owner.get('/api/notifications/my')))).toEqual(
      ['Old one', bn['New booking request']].sort()
    );
  });

  it('is remembered with the account', async () => {
    const tenant = await signedIn('tenant');
    const { body } = await tenant.put('/api/auth/me', { language: 'bn' }).expect(200);
    expect(body.data.user.language).toBe('bn');
    await tenant.put('/api/auth/me', { language: 'xx' }).expect(400);
    // An account from before there was a choice
    await User.collection.updateOne({ _id: tenant.user._id }, { $unset: { language: 1 } });
    expect((await tenant.get('/api/auth/session')).body.data.user.language).toBe('en');
  });
});

describe('searching for a place', () => {
  const find = async (search) => {
    const guest = await visitor(app);
    const { body } = await guest.get(`/api/properties?search=${encodeURIComponent(search)}`);
    return body.data.properties.map(({ location }) => location).sort();
  };

  it('finds it in either language and spelling', async () => {
    const owner = await createUser('owner');
    for (const location of ['Dhanmondi, Dhaka', 'ধানমন্ডি ২৭, ঢাকা', 'Agrabad, Chittagong']) {
      await createProperty(owner, { location, type: 'House' });
    }
    const both = ['Dhanmondi, Dhaka', 'ধানমন্ডি ২৭, ঢাকা'].sort();
    expect(await find('ধানমন্ডি')).toEqual(both);
    expect(await find('dhanmondi')).toEqual(both);
    expect(await find('ধানম')).toEqual(both);
    expect(await find('চট্টগ্রাম')).toEqual(['Agrabad, Chittagong']);
    expect(await find('Agrabad, Chattogram')).toEqual(['Agrabad, Chittagong']);
    expect(await find('বাড়ি')).toHaveLength(3);
    expect(await find('.*')).toEqual([]);
  });
});
