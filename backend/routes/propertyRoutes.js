import express from 'express';
import { body } from 'express-validator';
import {
  createProperty,
  deleteProperty,
  getFacets,
  getMapProperties,
  getProperties,
  getPropertiesByOwner,
  getProperty,
  getPropertyByPropertyId,
  getPropertyImage,
  getSuggestedProperties,
  getTopRatedProperties,
  unwatchProperty,
  updateProperty,
  viewProperty,
  watchProperty,
} from '../controllers/propertyController.js';
import { authenticateToken, authorize, checkOwnership, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import Property from '../models/Property.js';
import {
  MAX_IMAGES,
  MAX_TOTAL_IMAGES_LENGTH,
  isImageReference,
  isListingImageAddress,
} from '../utils/images.js';
import { AVAILABILITY_STATUSES, PROPERTY_TYPES } from '../utils/propertyFilter.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['id', 'ownerId']);

const isAmenity = (item) => typeof item === 'string' && item.trim() !== '' && item.length <= 100;

// A new listing needs every main field; an edit may send only what changed
const listingRules = ({ isUpdate }) => {
  const main = (name) => (isUpdate ? body(name).optional() : body(name));
  const isPhoto = (image) => isImageReference(image) || (isUpdate && isListingImageAddress(image));
  return [
    main('title')
      .isString()
      .trim()
      .isLength({ min: 3, max: 120 })
      .withMessage('Title must be 3 to 120 characters'),
    main('description')
      .isString()
      .trim()
      .isLength({ min: 10, max: 5000 })
      .withMessage('Description must be 10 to 5000 characters'),
    main('location')
      .isString()
      .trim()
      .isLength({ min: 2, max: 200 })
      .withMessage('Location must be 2 to 200 characters'),
    main('price')
      .isFloat({ min: 0, max: 100_000_000 })
      .withMessage('Rent must be 0 or more')
      .toFloat(),
    body('latitude')
      .optional({ values: 'null' })
      .isFloat({ min: -90, max: 90 })
      .withMessage('Latitude must be between -90 and 90')
      .toFloat(),
    body('longitude')
      .optional({ values: 'null' })
      .isFloat({ min: -180, max: 180 })
      .withMessage('Longitude must be between -180 and 180')
      .toFloat(),
    body('bedrooms')
      .optional()
      .isInt({ min: 0, max: 50 })
      .withMessage('Bedrooms must be 0 to 50')
      .toInt(),
    body('bathrooms')
      .optional()
      .isInt({ min: 0, max: 50 })
      .withMessage('Bathrooms must be 0 to 50')
      .toInt(),
    body('size')
      .optional({ values: 'null' })
      .isFloat({ min: 0 })
      .withMessage('Size must be 0 or more')
      .toFloat(),
    body('type').optional().isIn(PROPERTY_TYPES).withMessage('Choose a type from the list'),
    body('availabilityStatus')
      .optional()
      .isIn(AVAILABILITY_STATUSES)
      .withMessage('Choose a status from the list'),
    main('images')
      .isArray({ min: 1, max: MAX_IMAGES })
      .withMessage('Add 1 to 10 photos')
      .bail()
      .custom((images) => images.every(isPhoto))
      .withMessage('Each photo must be a JPEG, PNG, WebP or GIF under 2 MB, or an https address')
      .custom(
        (images) => images.reduce((sum, image) => sum + image.length, 0) <= MAX_TOTAL_IMAGES_LENGTH
      )
      .withMessage('The photos are too large together. Use fewer or smaller ones.'),
    body('amenities')
      .optional()
      .isArray({ max: 50 })
      .withMessage('Amenities must be a list')
      .bail()
      .custom((items) => items.every(isAmenity))
      .withMessage('Each amenity must be short text'),
  ];
};

router.get('/', getProperties);
router.get('/facets', getFacets);
router.get('/map', getMapProperties);
router.get('/top-rated', getTopRatedProperties);
router.get('/suggested', authenticateToken, getSuggestedProperties);
router.get('/owner/:ownerId', getPropertiesByOwner);
router.get('/property-id/:propertyId', optionalAuth, getPropertyByPropertyId);
router.get('/:id/images/:index', getPropertyImage);
router.get('/:id', optionalAuth, getProperty);
router.post('/:id/view', optionalAuth, viewProperty);
router.put('/:id/watch', authenticateToken, authorize('tenant'), watchProperty);
router.delete('/:id/watch', authenticateToken, authorize('tenant'), unwatchProperty);

const mayList = [authenticateToken, authorize('owner', 'admin')];
const ownsListing = checkOwnership(Property, 'Property');

router.post('/', mayList, validate(listingRules({ isUpdate: false })), createProperty);
router.put(
  '/:id',
  mayList,
  ownsListing,
  validate(listingRules({ isUpdate: true })),
  updateProperty
);
router.delete('/:id', mayList, ownsListing, deleteProperty);

export default router;
