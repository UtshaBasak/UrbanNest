import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import User from '../models/User.js';
import { checkPhoneKey, isSealed, openPhone, readKey, sealPhone } from '../utils/sealedPhone.js';
import { PASSWORD, createProperty, createUser, signedIn, visitor } from './helpers/app.js';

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
  await User.deleteMany({});
  await checkPhoneKey(User);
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
    expect(await checkPhoneKey(User)).toBe(false);
    const late = await createUser('tenant', { phone: '01898765432' });
    expect(await storedPhone(late)).toBe('01898765432');
    vi.stubEnv('DATA_ENCRYPTION_KEY', key);
    expect(await checkPhoneKey(User)).toBe(true);
    expect((await User.findById(other._id)).phone).toBe(PHONE);
  });
});
