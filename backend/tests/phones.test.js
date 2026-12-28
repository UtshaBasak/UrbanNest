import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SiteMark from '../models/SiteMark.js';
import User from '../models/User.js';
import { encryptStoredPhones } from '../utils/encryptPhones.js';
import {
  checkPhoneKey,
  isSealed,
  markPhoneKey,
  openPhone,
  readKey,
  sealPhone,
} from '../utils/sealedPhone.js';
import {
  PASSWORD,
  createBooking,
  createProperty,
  createUser,
  signedIn,
  visitor,
} from './helpers/app.js';

const PHONE = '+8801712345678';
const newKey = () => crypto.randomBytes(32).toString('base64');
const storedPhone = async (user) =>
  (await User.collection.findOne({ _id: user._id }, { projection: { phone: 1 } })).phone;
const setStored = (user, phone) =>
  User.collection.updateOne({ _id: user._id }, { $set: { phone } });

let key;
beforeEach(() => {
  key = newKey();
  vi.stubEnv('DATA_ENCRYPTION_KEY', key);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all([User.deleteMany({}), SiteMark.deleteMany({})]);
  await checkPhoneKey(User, SiteMark);
});

describe('a sealed phone number', () => {
  it('opens with its key only, and looks different every time', () => {
    const sealed = sealPhone(PHONE);
    expect(sealed).not.toContain('1712345678');
    expect(sealPhone(PHONE)).not.toBe(sealed);
    expect(sealPhone(sealed)).toBe(sealed);
    expect(openPhone(sealed)).toBe(PHONE);
    vi.stubEnv('DATA_ENCRYPTION_KEY', newKey());
    expect(openPhone(sealed)).toBe('');
    vi.stubEnv('DATA_ENCRYPTION_KEY', '');
    expect(openPhone(sealed)).toBe('');
    expect([sealPhone(PHONE), openPhone(PHONE)]).toEqual([PHONE, PHONE]);
  });

  it('cannot be changed unnoticed', () => {
    const bytes = Buffer.from(sealPhone(PHONE).slice(6), 'base64');
    bytes[bytes.length - 1] ^= 1;
    expect(openPhone(`enc:1:${bytes.toString('base64')}`)).toBe('');
    expect(openPhone('enc:1:')).toBe('');
  });

  it('needs a key of the right length', () => {
    vi.stubEnv('DATA_ENCRYPTION_KEY', 'too-short');
    expect(() => readKey()).toThrow('32 bytes');
  });
});

describe('the site with sealed numbers', () => {
  it('shows them to the same people as before, and stores none as it is', async () => {
    const browser = await visitor();
    const joined = await browser
      .post('/api/auth/register', {
        name: 'Omar Faruk',
        email: 'omar@example.com',
        password: PASSWORD,
        phone: '+880 1712-345678',
        role: 'owner',
      })
      .expect(201);
    expect(joined.body.data.user.phone).toBe(PHONE);
    const omar = await User.findOne({ email: 'omar@example.com' });
    expect(omar.phone).toBe(PHONE);
    expect(isSealed(await storedPhone(omar))).toBe(true);

    const { _id } = await createProperty(omar);
    const guest = await visitor();
    const { property } = (await guest.get(`/api/properties/${_id}`)).body.data;
    expect(property.owner.phone).toBe(PHONE);
    expect((await guest.get(`/api/users/${omar._id}`)).body.data.user.phone).toBe(PHONE);
    const copy = JSON.parse((await browser.get('/api/auth/me/export')).text);
    expect(copy.account.phone).toBe(PHONE);

    await browser.put('/api/auth/me', { phone: '01898765432' }).expect(200);
    expect(isSealed(await storedPhone(omar))).toBe(true);
    expect((await browser.get('/api/auth/me')).body.data.user.phone).toBe('01898765432');
    await browser.put('/api/auth/me', { phone: 'none' }).expect(400);
  });

  it('keeps the badge when the number stays the same', async () => {
    const owner = await signedIn('owner', { phone: PHONE, verifiedAt: new Date() });
    await owner.put('/api/auth/me', { phone: PHONE }).expect(200);
    expect((await User.findById(owner.user._id)).verifiedAt).not.toBeNull();
    await owner.put('/api/auth/me', { phone: '01898765432' }).expect(200);
    expect((await User.findById(owner.user._id)).verifiedAt).toBeNull();
  });

  it('lets administrators find a part of a number, old or sealed', async () => {
    const admin = await signedIn('admin');
    const sealed = await createUser('tenant', { phone: PHONE });
    const old = await createUser('tenant');
    await setStored(old, '+8801712000000');
    const find = async (search) =>
      (
        await admin.get(`/api/admin/tenants?search=${encodeURIComponent(search)}`)
      ).body.data.tenants.map(({ phone }) => phone);
    expect((await find('01712')).sort()).toEqual(['+8801712000000', PHONE]);
    expect(await find('1712-345')).toEqual([PHONE]);
    expect(await find('99999')).toEqual([]);
    expect(isSealed(await storedPhone(sealed))).toBe(true);
  });

  it('never shows the sealed text, and works on, without the key', async () => {
    const owner = await signedIn('owner', { phone: PHONE });
    vi.stubEnv('DATA_ENCRYPTION_KEY', '');
    const { text, body } = await owner.get('/api/auth/me').expect(200);
    expect(text).not.toContain('enc:');
    expect(body.data.user.phone).toBe('');
    await owner.put('/api/auth/me', { name: 'Omar F' }).expect(200);
    vi.stubEnv('DATA_ENCRYPTION_KEY', key);
    expect((await owner.get('/api/auth/me')).body.data.user.phone).toBe(PHONE);
  });

  it('does not seal with a key that does not fit the others', async () => {
    const other = await createUser('tenant', { phone: PHONE });
    vi.stubEnv('DATA_ENCRYPTION_KEY', newKey());
    expect(await checkPhoneKey(User, SiteMark)).toBe(false);
    const late = await createUser('tenant', { phone: '01898765432' });
    expect(await storedPhone(late)).toBe('01898765432');
    vi.stubEnv('DATA_ENCRYPTION_KEY', key);
    expect(await checkPhoneKey(User, SiteMark)).toBe(true);
    expect((await User.findById(other._id)).phone).toBe(PHONE);
  });
});

describe('encrypting what is stored', () => {
  const people = async () => {
    const users = [await createUser('tenant'), await createUser('owner')];
    for (const user of users) await setStored(user, PHONE);
    await markPhoneKey(SiteMark);
    return users;
  };
  const allStored = (users) => Promise.all(users.map(storedPhone));

  it('needs the key that the live site started with', async () => {
    const users = [await createUser('tenant')];
    await setStored(users[0], PHONE);
    await expect(encryptStoredPhones({ dryRun: true })).rejects.toThrow('Start the live site');
    await markPhoneKey(SiteMark);
    // One wrong letter, before any number was sealed
    vi.stubEnv('DATA_ENCRYPTION_KEY', newKey());
    await expect(encryptStoredPhones()).rejects.toThrow('not the DATA_ENCRYPTION_KEY');
    // A second start with it does not make it the right one
    await markPhoneKey(SiteMark);
    vi.stubEnv('DATA_ENCRYPTION_KEY', key);
    expect(await checkPhoneKey(User, SiteMark)).toBe(true);
    expect(await allStored(users)).toEqual([PHONE]);
  });

  it('counts, changes, can be repeated and undone, and leaves the dates', async () => {
    const users = await people();
    const { updatedAt } = await User.findById(users[0]._id).lean();
    expect(await encryptStoredPhones({ dryRun: true })).toMatchObject({ changed: 2, already: 0 });
    expect(await allStored(users)).toEqual([PHONE, PHONE]);
    expect(await encryptStoredPhones()).toMatchObject({ changed: 2 });
    expect((await allStored(users)).every(isSealed)).toBe(true);
    expect(await encryptStoredPhones()).toMatchObject({ changed: 0, already: 2 });
    expect((await User.findById(users[0]._id).lean()).updatedAt).toEqual(updatedAt);
    expect(await encryptStoredPhones({ undo: true })).toMatchObject({ changed: 2 });
    expect(await allStored(users)).toEqual([PHONE, PHONE]);
  });
});

describe('every page that shows people', () => {
  it('sends no sealed text', async () => {
    const admin = await signedIn('admin', { phone: PHONE });
    const owner = await signedIn('owner', { phone: PHONE });
    const tenant = await signedIn('tenant', { phone: PHONE });
    const { _id: home } = await createProperty(owner.user);
    const { _id: booking } = await createBooking(tenant.user, { _id: home });
    await owner.post('/api/verification', { note: 'Please check me, I own two flats.' });
    await tenant.post(`/api/messages/${booking}`, { text: 'Hello' });
    await tenant.post('/api/users/me/favourites', {
      itemType: 'owner',
      itemId: String(owner.user._id),
    });
    const shared = ['/auth/me', '/auth/session', '/auth/me/export', '/bookings/my', '/users'];
    const both = [...shared, '/messages', `/messages/${booking}`, '/leave-requests/my'].concat([
      '/viewings/my',
      `/agreements/${booking}`,
      `/rent/${booking}`,
      `/properties/${home}`,
      '/properties',
      `/users/${owner.user._id}`,
      `/users/${tenant.user._id}`,
    ]);
    const pages = [
      ...both.flatMap((page) => [
        [owner, page],
        [tenant, page],
      ]),
      [tenant, '/users/me/favourites'],
      ...[
        ...shared,
        ...['owners', 'tenants', 'admins', 'properties', 'bookings', 'viewings', 'reviews'].map(
          (name) => `/admin/${name}`
        ),
        ...['verifications', 'reports', 'content-reports', 'activity', 'insights'].map(
          (name) => `/admin/${name}`
        ),
        `/users/${tenant.user._id}`,
      ].map((page) => [admin, page]),
    ];
    const wrong = [];
    for (const [browser, page] of pages) {
      const { status, text } = await browser.get(`/api${page}`);
      if (status !== 200 || text.includes('enc:1:')) wrong.push([browser.user.role, page, status]);
    }
    expect(wrong).toEqual([]);
  });
});
