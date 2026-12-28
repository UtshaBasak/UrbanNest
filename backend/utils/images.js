// Photos are stored as data URLs inside their document. Sending those in every response would make
// a page of listings many megabytes, so responses carry a short address instead and the browser
// fetches (and caches) each photo from there.

import { openPhone } from './sealedPhone.js';

const INLINE_PREFIX = 'data:';
const INLINE_IMAGE = /^data:(image\/(?:jpeg|png|webp|gif|avif));base64,([a-z0-9+/=\s]+)$/i;
const DEMO_IMAGE = /^\/demo\/[a-z0-9-]+\.svg$/;
const HOSTED_IMAGE = /^https:\/\/\S+$/i;

export const MAX_IMAGES = 10;
export const MAX_IMAGE_LENGTH = 3_000_000; // about 2.2 MB once base64-encoded
export const MAX_TOTAL_IMAGES_LENGTH = 14_000_000; // a MongoDB document is capped at 16 MB
export const MAX_AVATAR_LENGTH = 600_000;

// SVG is left out on purpose: served from our own address it could run scripts
export const isImageReference = (value, maxLength = MAX_IMAGE_LENGTH) =>
  typeof value === 'string' &&
  value.length <= maxLength &&
  (HOSTED_IMAGE.test(value) || DEMO_IMAGE.test(value) || INLINE_IMAGE.test(value));

export const isAvatarReference = (value) =>
  value === '' || isImageReference(value, MAX_AVATAR_LENGTH);

// Turn a stored data URL into bytes. Returns null for anything that is not a supported photo.
export const decodeInlineImage = (value) => {
  const match = typeof value === 'string' ? INLINE_IMAGE.exec(value) : null;
  return match ? { type: match[1].toLowerCase(), bytes: Buffer.from(match[2], 'base64') } : null;
};

export const sendImage = (res, value) => {
  const image = decodeInlineImage(value);
  if (!image) return res.status(404).json({ message: 'Image not found' });
  return (
    res
      .set('Content-Type', image.type)
      // The address changes whenever the document does, so a copy never goes stale
      .set('Cache-Control', 'public, max-age=31536000, immutable')
      .send(image.bytes)
  );
};

// Projection expressions that keep a data URL's prefix only, so the bytes stay in the database
const withoutBytes = (path) => ({
  $cond: [{ $eq: [{ $substrCP: [path, 0, 5] }, INLINE_PREFIX] }, INLINE_PREFIX, path],
});
const listedImages = (images) => ({
  $map: { input: images, as: 'image', in: withoutBytes('$$image') },
});
const storedImages = { $ifNull: ['$images', []] };
const avatarField = withoutBytes({ $ifNull: ['$profileImage', ''] });

const fields = (names) => Object.fromEntries(names.split(' ').map((name) => [name, 1]));

export const PROPERTY_SELECT = {
  ...fields(
    'propertyId owner title description location latitude longitude price bedrooms bathrooms ' +
      'area size propertyType type amenities availabilityStatus isActive createdAt updatedAt'
  ),
  images: listedImages(storedImages),
};
// For thumbnails: the first photo only
export const PROPERTY_CARD_SELECT = {
  ...fields('title type location price owner updatedAt'),
  images: listedImages({ $slice: [storedImages, 1] }),
};
export const PERSON_SELECT = {
  ...fields('name role verifiedAt updatedAt'),
  profileImage: avatarField,
};
// Owners publish their contact details as part of a listing
export const OWNER_CONTACT_SELECT = { ...PERSON_SELECT, ...fields('email phone') };
export const ACCOUNT_SELECT = {
  ...fields(
    'name email phone role verifiedAt language emailConfirmedAt mutedEmails ' +
      'isActive passwordSet passwordChangedAt signedOutAt createdAt updatedAt'
  ),
  profileImage: avatarField,
};

const version = (doc) => new Date(doc.updatedAt || 0).getTime();
const toPlain = (doc) => (typeof doc?.toObject === 'function' ? doc.toObject() : doc);
const isPopulated = (value) => Boolean(value?._id && value.name);

export const presentUser = (doc) => {
  const user = toPlain(doc);
  if (!user) return user;
  const {
    password: _password,
    passwordChangedAt: _changed,
    signedOutAt: _signedOut,
    verifiedAt,
    ...rest
  } = user;
  if ('phone' in rest) rest.phone = openPhone(rest.phone);
  if (rest.role === 'owner') rest.verified = Boolean(verifiedAt);
  if (typeof rest.profileImage === 'string' && rest.profileImage.startsWith(INLINE_PREFIX)) {
    rest.profileImage = `/api/users/${rest._id}/avatar?v=${version(rest)}`;
  }
  return rest;
};

export const presentProperty = (doc) => {
  const property = toPlain(doc);
  if (!property) return property;
  const images = (property.images || []).map((image, index) =>
    image.startsWith(INLINE_PREFIX)
      ? `/api/properties/${property._id}/images/${index}?v=${version(property)}`
      : image
  );
  return {
    ...property,
    images,
    ...(isPopulated(property.owner) ? { owner: presentUser(property.owner) } : {}),
  };
};

const LISTING_IMAGE = /^\/api\/properties\/([a-f0-9]{24})\/images\/(\d+)(?:\?v=\d+)?$/;
export const isListingImageAddress = (value) =>
  typeof value === 'string' && LISTING_IMAGE.test(value);

// An edited listing sends back the addresses of the photos it keeps. Put the stored photos in
// their place. Returns null when an address points at a photo this listing does not have.
export const restoreStoredImages = (images, storedList, propertyId) => {
  const restored = images.map((image) => {
    const match = LISTING_IMAGE.exec(image);
    if (!match) return image;
    const [, listing, index] = match;
    return listing === String(propertyId) ? storedList[Number(index)] : undefined;
  });
  return restored.every(Boolean) ? restored : null;
};
