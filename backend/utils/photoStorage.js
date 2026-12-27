import { removeImages } from '../config/cloudinary.js';
import Property from '../models/Property.js';
import User from '../models/User.js';

/** Delete a member's photos from storage, keeping any that a listing or a profile still shows. */
export const removeUnusedImages = async (urls, ownerId) => {
  const hosted = urls.filter((url) => typeof url === 'string' && url.startsWith('https:'));
  if (!hosted.length) return;
  const [listed, profiles] = await Promise.all([
    Property.distinct('images', { images: { $in: hosted } }),
    User.distinct('profileImage', { profileImage: { $in: hosted } }),
  ]);
  const used = new Set([...listed, ...profiles]);
  await removeImages(
    hosted.filter((url) => !used.has(url)),
    ownerId
  );
};
