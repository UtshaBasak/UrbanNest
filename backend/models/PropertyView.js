import mongoose from 'mongoose';

const KEPT_SECONDS = 90 * 24 * 60 * 60;

// One look at a listing, by one person on one day. The key is a hash that changes every day, so it
// says neither who it was nor that two days had the same visitor.
const propertyViewSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
  createdAt: { type: Date, default: Date.now },
});
propertyViewSchema.index({ createdAt: 1 }, { expireAfterSeconds: KEPT_SECONDS });
propertyViewSchema.index({ property: 1, createdAt: 1 });

export default mongoose.model('PropertyView', propertyViewSchema);
