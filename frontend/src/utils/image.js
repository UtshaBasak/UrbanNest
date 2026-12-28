import { API_BASE_URL } from '../api/client';
import { t } from '../i18n';

export const PLACEHOLDER = '/placeholder.svg';
export const MAX_IMAGES = 10;
const MAX_IMAGE_CHARS = 2_500_000;
const MAX_TOTAL_CHARS = 14_000_000;
const PHOTO = { maxSide: 1600, quality: 0.8 };
const AVATAR = { maxSide: 384, quality: 0.85 };

const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

/**
 * The address to load a photo from. Cloudinary is asked for the width that is shown, in the best
 * format the browser knows; "/api/…" addresses live wherever the API does.
 */
export const imageSrc = (src, width = 800) => {
  if (!src) return PLACEHOLDER;
  if (src.startsWith('/api/')) return `${API_BASE_URL}${src.slice(4)}`;
  return src.replace(CLOUDINARY, `$1f_auto,q_auto,c_limit,w_${width}/$2`);
};

// Shrink a photo in the browser and return it as a JPEG data URL
const compress = async (file, { maxSide, quality }) => {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(t('“{name}” is not a photo this browser can read', { name: file.name }));
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  // JPEG has no transparency, so see-through areas become white rather than black
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = canvas.toDataURL('image/jpeg', quality);
  if (data.length > MAX_IMAGE_CHARS)
    throw new Error(t('“{name}” is too large', { name: file.name }));
  return data;
};

export const compressAvatar = (file) => compress(file, AVATAR);

// Keeps every photo that works and explains the ones that do not
export const compressPhotos = async (files, existing = []) => {
  const room = MAX_IMAGES - existing.length;
  const problems =
    files.length > room ? [t('A listing holds up to {MAX_IMAGES} photos', { MAX_IMAGES })] : [];
  const images = [...existing];
  for (const file of files.slice(0, room)) {
    try {
      images.push(await compress(file, PHOTO));
    } catch (error) {
      problems.push(error.message);
    }
  }
  if (images.reduce((sum, image) => sum + image.length, 0) > MAX_TOTAL_CHARS) {
    return { images: existing, problems: [t('Together these photos are too large')] };
  }
  return { images, problems };
};
