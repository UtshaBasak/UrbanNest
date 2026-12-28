import mongoose from 'mongoose';

// A tenant who wants to know when a listing is free again. Gone once they have been told.
const watchSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
  },
  { timestamps: true }
);
watchSchema.index({ property: 1, user: 1 }, { unique: true });
watchSchema.index({ user: 1 });

export default mongoose.model('Watch', watchSchema);
