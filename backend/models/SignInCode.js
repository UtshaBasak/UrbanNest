import mongoose from 'mongoose';

// The code a person has to type after their password. One at a time, and only as a hash.
const signInCodeSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  hash: { type: String, required: true },
  tries: { type: Number, default: 0 },
  sentAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
});
signInCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('SignInCode', signInCodeSchema);
