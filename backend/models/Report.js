import mongoose from 'mongoose';

// Someone asking an administrator to look at a conversation. Only then can an administrator read it.
const reportSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
    },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reported: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    closedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// One open report per person and conversation
reportSchema.index(
  { conversation: 1, reporter: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } }
);
reportSchema.index({ status: 1, createdAt: 1 });

export default mongoose.model('Report', reportSchema);
