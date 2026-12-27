import crypto from 'node:crypto';
import request from 'supertest';
import { createApp } from '../../app.js';
import Booking from '../../models/Booking.js';
import Property from '../../models/Property.js';
import User from '../../models/User.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const makePassword = () => `a1-${crypto.randomBytes(8).toString('hex')}`;
export const PASSWORD = makePassword();
export const app = createApp({ clientDir: 'no-build-here' });
export const daysFromNow = (days) => new Date(Date.now() + days * DAY_MS);

// A one-pixel PNG
export const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

let counter = 0;

// A browser: it keeps cookies and sends the CSRF token with every change
export const visitor = async (target = app) => {
  const agent = request.agent(target);
  const { body } = await agent.get('/api/csrf-token');
  const send = (method) => (url, data) =>
    agent[method](url).set('X-CSRF-Token', body.data.csrfToken).send(data);
  return {
    agent,
    get: (url) => agent.get(url),
    post: send('post'),
    put: send('put'),
    delete: send('delete'),
  };
};

export const createUser = (role = 'tenant', fields = {}) => {
  counter += 1;
  return User.create({
    name: `${role} ${counter}`,
    email: `${role}${counter}@example.com`,
    password: PASSWORD,
    phone: '+8801700000000',
    role,
    ...fields,
  });
};

// Someone who is signed in, with their account as `user`
export const signedIn = async (role, fields) => {
  const user = await createUser(role, fields);
  const browser = await visitor();
  await browser.post('/api/auth/login', { email: user.email, password: PASSWORD }).expect(200);
  return { ...browser, user };
};

export const createProperty = (owner, fields = {}) =>
  Property.create({
    owner: owner._id,
    title: 'Bright flat',
    description: 'A bright flat close to the lake.',
    location: 'Dhanmondi, Dhaka',
    price: 30000,
    bedrooms: 2,
    bathrooms: 1,
    size: 1000,
    type: 'Apartment',
    images: [PIXEL],
    ...fields,
  });

// Goes around the model's "not in the past" rule, so a stay can be under way or over
export const createBooking = async (tenant, property, fields = {}) => {
  const { insertedId } = await Booking.collection.insertOne({
    tenant: tenant._id,
    property: property._id,
    startDate: daysFromNow(-10),
    endDate: daysFromNow(20),
    totalAmount: 30000,
    status: 'approved',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...fields,
  });
  return Booking.findById(insertedId);
};
