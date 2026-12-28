import mongoose from 'mongoose';
import { generatePropertyId } from '../utils/propertyId.js';

const propertySchema = new mongoose.Schema(
  {
    propertyId: {
      type: String,
      unique: true,
      default: generatePropertyId,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
    },
    location: {
      type: String,
    },
    latitude: {
      type: Number,
    },
    longitude: {
      type: Number,
    },
    coordinates: {
      latitude: Number,
      longitude: Number,
    },
    price: {
      type: Number,
      min: 0,
    },
    bedrooms: {
      type: Number,
    },
    bathrooms: {
      type: Number,
    },
    area: {
      type: Number,
      min: 0,
    },
    // Frontend uses `size` as well; keep both for compatibility
    size: {
      type: Number,
      min: 0,
    },
    propertyType: {
      type: String,
      enum: ['apartment', 'house', 'condo', 'villa', 'studio'],
    },
    // Frontend uses `type` field; keep a relaxed enum
    type: {
      type: String,
      enum: ['Apartment', 'House', 'Shop', 'Commercial Space', 'Land'],
    },
    images: [
      {
        type: String,
      },
    ],
    amenities: [
      {
        type: String,
      },
    ],
    availabilityStatus: {
      type: String,
      enum: ['Available', 'Booked', 'Not Available', 'Under Construction', 'Pre-booking Available'],
      default: 'Available',
    },
    // How often it was opened, and the lowest rent that people who saved it were told
    views: { type: Number, default: 0 },
    toldPrice: { type: Number },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

propertySchema.index({ latitude: 1, longitude: 1 });
propertySchema.index({ isActive: 1, createdAt: -1 });
propertySchema.index({ owner: 1, isActive: 1 });
propertySchema.index({ price: 1, bedrooms: 1, availabilityStatus: 1 });

export default mongoose.model('Property', propertySchema);
