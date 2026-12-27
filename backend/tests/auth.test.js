import { describe, expect, it } from 'vitest';
import Property from '../models/Property.js';
import User from '../models/User.js';
import { PASSWORD, createProperty, createUser, signedIn, visitor } from './helpers/app.js';

const newcomer = {
  name: 'Rina Akter',
  email: 'Rina@Example.com',
  password: 'garden-gate-7',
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
    expect(JSON.stringify(body)).not.toContain('password');
    await browser.get('/api/auth/me').expect(200);
  });

  it('cannot create an administrator', async () => {
    const browser = await visitor();
    await browser.post('/api/auth/register', { ...newcomer, role: 'admin' }).expect(400);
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
    await browser.post('/api/auth/register', newcomer).expect(201);
    await browser.post('/api/auth/register', newcomer).expect(409);
  });

  it('refuses a picture that could carry a script', async () => {
    const browser = await visitor();
    const profileImage = 'data:image/svg+xml;base64,PHN2Zy8+';
    await browser.post('/api/auth/register', { ...newcomer, profileImage }).expect(400);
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
    await browser.post('/api/auth/login', { email: { $ne: null }, password: 'x' }).expect(400);
  });

  it('stops working when the account is deactivated', async () => {
    const tenant = await signedIn('tenant');
    await User.updateOne({ _id: tenant.user._id }, { isActive: false });
    await tenant.get('/api/auth/me').expect(401);
  });

  it('ends when the person signs out', async () => {
    const tenant = await signedIn('tenant');
    await tenant.post('/api/auth/logout').expect(200);
    await tenant.get('/api/auth/me').expect(401);
  });
});

describe('changing the password', () => {
  it('needs the current one', async () => {
    const tenant = await signedIn('tenant');
    const change = { currentPassword: 'wrong', newPassword: 'another-gate-8' };
    await tenant.put('/api/auth/password', change).expect(400);
  });

  it('signs out other devices and keeps this one', async () => {
    const here = await signedIn('tenant');
    const elsewhere = await visitor();
    await elsewhere
      .post('/api/auth/login', { email: here.user.email, password: PASSWORD })
      .expect(200);
    // Sign-in times are kept in whole seconds
    await new Promise((resolve) => setTimeout(resolve, 2100));

    const newPassword = 'another-gate-8';
    await here.put('/api/auth/password', { currentPassword: PASSWORD, newPassword }).expect(200);
    await here.get('/api/auth/me').expect(200);
    await elsewhere.get('/api/auth/me').expect(401);
    await elsewhere
      .post('/api/auth/login', { email: here.user.email, password: newPassword })
      .expect(200);
  });
});

describe('deleting an account', () => {
  it('removes the listings with it', async () => {
    const owner = await signedIn('owner');
    await createProperty(owner.user);
    await owner.delete('/api/auth/me').expect(200);
    expect(await Property.countDocuments()).toBe(0);
    await owner.get('/api/auth/me').expect(401);
  });

  it('is refused for an administrator', async () => {
    const admin = await signedIn('admin');
    await admin.delete('/api/auth/me').expect(403);
  });
});
