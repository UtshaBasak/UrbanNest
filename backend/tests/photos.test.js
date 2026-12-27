import { v2 as cloudinary } from 'cloudinary';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Property from '../models/Property.js';
import User from '../models/User.js';
import { PIXEL, createProperty, createUser, signedIn } from './helpers/app.js';

const CLOUD = 'https://res.cloudinary.com/nest/image/upload/v1/';
let upload;
let destroy;

beforeEach(() => {
  vi.stubEnv('CLOUDINARY_CLOUD_NAME', 'nest');
  vi.stubEnv('CLOUDINARY_API_KEY', 'key');
  vi.stubEnv('CLOUDINARY_API_SECRET', 'not-a-real-one');
  upload = vi
    .spyOn(cloudinary.uploader, 'upload')
    .mockImplementation(async (_image, { public_id: id }) => ({ secure_url: `${CLOUD}${id}.png` }));
  destroy = vi.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'ok' });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const listing = {
  title: 'Garden flat',
  description: 'Ground floor, with a small garden.',
  location: 'Lalmatia, Dhaka',
  price: 25000,
  images: [PIXEL, PIXEL],
};
const photoOf = (user, name) => `${CLOUD}urbannest/${user._id}/${name}.png`;
const removed = () => destroy.mock.calls.map(([id]) => id);

describe('photos on Cloudinary', () => {
  it("go to the member's folder, and only their address is stored", async () => {
    const owner = await signedIn('owner');
    const { status } = await owner.post('/api/properties', listing);
    expect(status).toBe(201);
    const { images } = await Property.findOne();
    expect(images).toHaveLength(2);
    expect(images.every((url) => url.startsWith(`${CLOUD}urbannest/${owner.user._id}/`))).toBe(
      true
    );
  });

  it('are not uploaded for a listing that is refused', async () => {
    const owner = await signedIn('owner');
    const { status } = await owner.post('/api/properties', { ...listing, price: -1 });
    expect(status).toBe(400);
    expect(upload).not.toHaveBeenCalled();
  });

  it('are taken back when one of them cannot be uploaded', async () => {
    const owner = await signedIn('owner');
    upload.mockRejectedValueOnce(new Error('Busy'));
    const { status } = await owner.post('/api/properties', listing);
    expect(status).toBe(502);
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(await Property.countDocuments()).toBe(0);
  });

  it('are removed when an edit drops them, and not uploaded twice', async () => {
    const owner = await signedIn('owner');
    const [kept, dropped] = ['kept', 'dropped'].map((name) => photoOf(owner.user, name));
    const { _id } = await createProperty(owner.user, { images: [kept, dropped] });
    const { status } = await owner.put(`/api/properties/${_id}`, { images: [kept] });
    expect(status).toBe(200);
    expect(upload).not.toHaveBeenCalled();
    expect(removed()).toEqual([`urbannest/${owner.user._id}/dropped`]);
  });

  it('stay while another listing shows them', async () => {
    const owner = await signedIn('owner');
    const shared = photoOf(owner.user, 'shared');
    const { _id } = await createProperty(owner.user, { images: [shared] });
    await createProperty(owner.user, { images: [shared] });
    await owner.put(`/api/properties/${_id}`, { images: [PIXEL] });
    expect(destroy).not.toHaveBeenCalled();
  });

  it("can never remove someone else's", async () => {
    const owner = await signedIn('owner');
    const theirs = photoOf(await createUser('owner'), 'theirs');
    const { _id } = await createProperty(owner.user, { images: [theirs] });
    await owner.put(`/api/properties/${_id}`, { images: [PIXEL] });
    expect(destroy).not.toHaveBeenCalled();
  });

  it('go with the account', async () => {
    const owner = await signedIn('owner');
    await createProperty(owner.user, { images: [photoOf(owner.user, 'home')] });
    await User.updateOne({ _id: owner.user._id }, { profileImage: photoOf(owner.user, 'me') });
    expect((await owner.delete('/api/auth/me')).status).toBe(200);
    expect(removed().sort()).toEqual(['home', 'me'].map((n) => `urbannest/${owner.user._id}/${n}`));
  });

  it('replace the old profile photo', async () => {
    const tenant = await signedIn('tenant', {});
    await User.updateOne({ _id: tenant.user._id }, { profileImage: photoOf(tenant.user, 'old') });
    const { body } = await tenant.put('/api/auth/me', { profileImage: PIXEL });
    expect(body.data.user.profileImage).toContain(`urbannest/${tenant.user._id}/`);
    expect(removed()).toEqual([`urbannest/${tenant.user._id}/old`]);
  });
});
