import mongoose from 'mongoose';

// A link sent by email. Only a hash of its secret is kept, so the database cannot open an account.
const accountTokenSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  purpose: { type: String, enum: ['confirm', 'reset'], required: true },
  hash: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
});

accountTokenSchema.index({ user: 1, purpose: 1, createdAt: -1 });
// MongoDB removes a token once its time has passed
accountTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('AccountToken', accountTokenSchema);
