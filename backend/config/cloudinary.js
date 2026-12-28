import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { HttpError } from '../utils/httpError.js';
import logger from './logger.js';

// Photos live on Cloudinary when its three settings are present. Without them (the demo, the tests,
// a first look at the project) they stay in the database and everything else works the same.

const FOLDER = 'urbannest';

const credentials = () => ({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
export const isCloudinaryOn = () => Object.values(credentials()).every(Boolean);

const isInline = (image) => typeof image === 'string' && image.startsWith('data:');

const upload = async (image, ownerId) => {
  const { secure_url: url } = await cloudinary.uploader.upload(image, {
    ...credentials(),
    // Each member has a folder, which is what later proves that a photo is theirs to remove
    public_id: `${FOLDER}/${ownerId}/${crypto.randomUUID()}`,
    resource_type: 'image',
    allowed_formats: ['jpg', 'png', 'webp', 'gif', 'avif'],
  });
  return url;
};

// The Cloudinary name of a photo in this member's folder, or null for any other address
export const ownPublicId = (url, ownerId) => {
  const base = `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;
  if (typeof url !== 'string' || !url.startsWith(base)) return null;
  const path = url.slice(base.length).replace(/^v\d+\//, '');
  const id = path.replace(/\.[a-z]+$/, '');
  return id.startsWith(`${FOLDER}/${ownerId}/`) ? id : null;
};

/** Delete photos that nothing uses any more. A failure is logged and leaves only a stray file. */
export const removeImages = async (urls, ownerId) => {
  if (!isCloudinaryOn()) return;
  const ids = urls.map((url) => ownPublicId(url, ownerId)).filter(Boolean);
  const results = await Promise.allSettled(
    ids.map((id) => cloudinary.uploader.destroy(id, { ...credentials(), invalidate: true }))
  );
  for (const { status, reason } of results) {
    if (status === 'rejected') logger.warn({ err: reason }, 'Could not delete a photo');
  }
};

/** Move newly sent photos to Cloudinary. Returns the list with their addresses in place. */
export const storeImages = async (images, ownerId) => {
  if (!isCloudinaryOn()) return images;
  const results = await Promise.allSettled(
    images.map((image) => (isInline(image) ? upload(image, ownerId) : image))
  );
  const failed = results.find(({ status }) => status === 'rejected');
  if (!failed) return results.map(({ value }) => value);

  // All or nothing: take back the ones that did arrive
  logger.error({ err: failed.reason }, 'Could not upload a photo');
  const arrived = results.filter(({ status }, i) => status === 'fulfilled' && isInline(images[i]));
  await removeImages(
    arrived.map(({ value }) => value),
    ownerId
  );
  throw new HttpError(502, 'Your photos could not be saved. Please try again in a moment.');
};
