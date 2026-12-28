import mongoose from 'mongoose';

// An invitation somebody sent. The address is kept as a keyed hash only: enough to write to it once
// and to recognise the person when they join.
const inviteSchema = new mongoose.Schema({
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  address: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
  joinedAt: { type: Date, default: null },
});
inviteSchema.index({ from: 1, createdAt: -1 });
inviteSchema.index({ createdAt: -1 });

export default mongoose.model('Invite', inviteSchema);
