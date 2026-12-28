import mongoose from 'mongoose';

// How often something with a daily limit was used. Gone two days later.
const usageCounterSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
usageCounterSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('UsageCounter', usageCounterSchema);
