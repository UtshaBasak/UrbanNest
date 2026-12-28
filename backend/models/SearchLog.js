import mongoose from 'mongoose';

const KEPT_SECONDS = 90 * 24 * 60 * 60;

// A search somebody sent, and how many listings it found. The key makes one person's repeated
// searches count once a day and, like `visitor`, changes daily and says nothing about who it was.
const searchLogSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  visitor: { type: String, required: true },
  text: { type: String, required: true, maxlength: 80 },
  found: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now },
});
searchLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: KEPT_SECONDS });

export default mongoose.model('SearchLog', searchLogSchema);
