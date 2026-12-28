import request from 'supertest';
import { describe, expect, it } from 'vitest';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import VerificationRequest from '../models/VerificationRequest.js';
import { app, createProperty, signedIn } from './helpers/app.js';

const note = 'Please call me after five.';
const ask = (owner) => owner.post('/api/verification', { note });
const verified = { verifiedAt: new Date() };

describe('asking for the verified badge', () => {
  it('goes to the administrators, once at a time', async () => {
    const admin = await signedIn('admin');
    const owner = await signedIn('owner');
    await owner.post('/api/verification', { note: 'short' }).expect(400);
    const answers = await Promise.all([ask(owner), ask(owner)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await Notification.countDocuments({ user: admin.user._id })).toBe(1);
    const { body } = await owner.get('/api/verification/my').expect(200);
    expect(body.data).toMatchObject({ verified: false, request: { status: 'pending', note } });
  });

  it('is for owners', async () => {
    expect((await ask(await signedIn('tenant'))).status).toBe(403);
    expect((await ask(await signedIn('owner', verified))).status).toBe(409);
  });
});

describe('deciding', () => {
  it('puts the badge on the profile and the listings', async () => {
    const [admin, owner] = [await signedIn('admin'), await signedIn('owner')];
    const home = await createProperty(owner.user);
    await ask(owner);
    const { body } = await admin.get('/api/admin/verifications').expect(200);
    const [waiting] = body.data.verifications;
    expect(waiting.owner.phone).toBe(owner.user.phone);
    expect(waiting.listings[0].title).toBe(home.title);

    const address = `/api/admin/verifications/${waiting._id}`;
    expect((await owner.put(address, { decision: 'approve' })).status).toBe(403);
    await admin.put(address, { decision: 'approve' }).expect(200);
    await admin.put(address, { decision: 'reject' }).expect(409);

    const person = (await request(app).get(`/api/users/${owner.user._id}`)).body.data.user;
    expect(person.verified).toBe(true);
    expect(person).not.toHaveProperty('verifiedAt');
    const listing = (await request(app).get(`/api/properties/${home._id}`)).body.data.property;
    expect(listing.owner.verified).toBe(true);
    const news = await Notification.findOne({ user: owner.user._id });
    expect(news.type).toBe('verification_approved');

    await admin.delete(`/api/admin/users/${owner.user._id}/verification`).expect(200);
    expect((await User.findById(owner.user._id)).verifiedAt).toBeNull();
  });

  it('can be a no with a reason, after which the owner can ask again', async () => {
    const [admin, owner] = [await signedIn('admin'), await signedIn('owner')];
    await ask(owner);
    const { _id } = await VerificationRequest.findOne();
    await admin
      .put(`/api/admin/verifications/${_id}`, { decision: 'reject', note: 'No answer' })
      .expect(200);
    const { body } = await owner.get('/api/verification/my');
    expect(body.data).toMatchObject({ verified: false, request: { decisionNote: 'No answer' } });
    expect((await ask(owner)).status).toBe(201);
  });
});

it('the badge goes when what was checked changes', async () => {
  const change = async (data) => {
    const owner = await signedIn('owner', verified);
    const name = { name: owner.user.name };
    const { body } = await owner.put('/api/auth/me', { ...name, ...data }).expect(200);
    return body.data.user.verified;
  };
  expect(await change({ language: 'bn' })).toBe(true);
  expect(await change({ name: 'Someone Else' })).toBe(false);
  expect(await change({ phone: '+8801811111111' })).toBe(false);
});
