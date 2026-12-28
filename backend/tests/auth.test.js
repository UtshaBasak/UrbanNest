import { describe, expect, it } from 'vitest';
import Property from '../models/Property.js';
import User from '../models/User.js';
import {
  PASSWORD,
  makePassword,
  createProperty,
  createUser,
  signedIn,
  visitor,
} from './helpers/app.js';

const newcomer = {
  name: 'Rina Akter',
  email: 'Rina@Example.com',
  password: PASSWORD,
  phone: '+880 1712-345678',
};

describe('creating an account', () => {
  it('signs the person in and never returns the password', async () => {
    const browser = await visitor();
    const { body } = await browser.post('/api/auth/register', newcomer).expect(201);
    expect(body.data.user).toMatchObject({
      email: 'rina@example.com',
      phone: '+8801712345678',
      role: 'tenant',
    });
    expect(JSON.stringify(body)).not.toMatch(/"password"|\$2[aby]\$/);
    expect((await browser.get('/api/auth/me')).status).toBe(200);
  });

  it('cannot create an administrator', async () => {
    const browser = await visitor();
    expect((await browser.post('/api/auth/register', { ...newcomer, role: 'admin' })).status).toBe(
      400
    );
    expect(await User.countDocuments()).toBe(0);
  });

  it.each([
    ['short', 'at least 8'],
    ['lettersonly', 'a letter and a number'],
    ['1234567890', 'a letter and a number'],
  ])('refuses the password "%s"', async (password, reason) => {
    const browser = await visitor();
    const { body } = await browser
      .post('/api/auth/register', { ...newcomer, password })
      .expect(400);
    expect(body.message).toContain(reason);
    expect(body.errors[0].path).toBe('password');
  });

  it('refuses a second account with the same address', async () => {
    const browser = await visitor();
    expect((await browser.post('/api/auth/register', newcomer)).status).toBe(201);
    expect((await browser.post('/api/auth/register', newcomer)).status).toBe(409);
  });

  it('refuses a picture that could carry a script', async () => {
    const browser = await visitor();
    const profileImage = 'data:image/svg+xml;base64,PHN2Zy8+';
    expect((await browser.post('/api/auth/register', { ...newcomer, profileImage })).status).toBe(
      400
    );
  });
});

describe('signing in', () => {
  it('gives the same answer for a wrong password and an unknown address', async () => {
    const user = await createUser();
    const browser = await visitor();
    const wrong = await browser.post('/api/auth/login', { email: user.email, password: 'nope' });
    const unknown = await browser.post('/api/auth/login', {
      email: 'who@example.com',
      password: 'nope',
    });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('refuses a query object in place of an address', async () => {
    const browser = await visitor();
    expect(
      (await browser.post('/api/auth/login', { email: { $ne: null }, password: 'x' })).status
    ).toBe(400);
  });

  it('stops working when the account is deactivated', async () => {
    const tenant = await signedIn('tenant');
    await User.updateOne({ _id: tenant.user._id }, { isActive: false });
    expect((await tenant.get('/api/auth/me')).status).toBe(401);
  });

  it('is reported by the session, which is empty for a visitor', async () => {
    const visit = await (await visitor()).get('/api/auth/session');
    expect([visit.status, visit.body.data.user]).toEqual([200, null]);
    const tenant = await signedIn('tenant');
    const { body } = await tenant.get('/api/auth/session');
    expect(body.data.user.email).toBe(tenant.user.email);
  });

  it('ends when the person signs out', async () => {
    const tenant = await signedIn('tenant');
    expect((await tenant.post('/api/auth/logout')).status).toBe(200);
    expect((await tenant.get('/api/auth/me')).status).toBe(401);
  });
});

describe('changing the password', () => {
  it('needs the current one', async () => {
    const tenant = await signedIn('tenant');
    const change = { currentPassword: 'wrong', newPassword: makePassword() };
    expect((await tenant.put('/api/auth/password', change)).status).toBe(400);
  });

  it('signs out other devices and keeps this one', async () => {
    const here = await signedIn('tenant');
    const elsewhere = await visitor();
    expect(
      (await elsewhere.post('/api/auth/login', { email: here.user.email, password: PASSWORD }))
        .status
    ).toBe(200);
    // Sign-in times are kept in whole seconds
    await new Promise((resolve) => setTimeout(resolve, 2100));

    const newPassword = makePassword();
    expect(
      (await here.put('/api/auth/password', { currentPassword: PASSWORD, newPassword })).status
    ).toBe(200);
    expect((await here.get('/api/auth/me')).status).toBe(200);
    expect((await elsewhere.get('/api/auth/me')).status).toBe(401);
    expect(
      (await elsewhere.post('/api/auth/login', { email: here.user.email, password: newPassword }))
        .status
    ).toBe(200);
  });
});

describe('deleting an account', () => {
  it('removes the listings with it', async () => {
    const owner = await signedIn('owner');
    await createProperty(owner.user);
    expect((await owner.delete('/api/auth/me')).status).toBe(200);
    expect(await Property.countDocuments()).toBe(0);
    expect((await owner.get('/api/auth/me')).status).toBe(401);
  });

  it('is refused for an administrator', async () => {
    const admin = await signedIn('admin');
    expect((await admin.delete('/api/auth/me')).status).toBe(403);
  });
});
