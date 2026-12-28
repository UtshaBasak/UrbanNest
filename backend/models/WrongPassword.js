import mongoose from 'mongoose';

// Wrong passwords for one address, which is kept as a hash. Forgotten after a quarter of an hour.
const wrongPasswordSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
wrongPasswordSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('WrongPassword', wrongPasswordSchema);
