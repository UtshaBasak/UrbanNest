import mongoose from 'mongoose';

// What a tenant and an owner write to each other about one booking
const conversationSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
    },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    lastText: { type: String, default: '' },
    lastSender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastAt: { type: Date },
    // How many messages each side has not opened yet
    unreadTenant: { type: Number, default: 0 },
    unreadOwner: { type: Number, default: 0 },
  },
  { timestamps: true }
);

conversationSchema.index({ tenant: 1, lastAt: -1 });
conversationSchema.index({ owner: 1, lastAt: -1 });

export default mongoose.model('Conversation', conversationSchema);
