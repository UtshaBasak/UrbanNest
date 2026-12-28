import mongoose from 'mongoose';

// A tenant's search, kept so they hear about new homes that match it
const savedSearchSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, maxlength: 200 },
    // The same names and texts as in the address of the search page
    params: { type: Map, of: String, required: true },
    paused: { type: Boolean, default: false },
  },
  { timestamps: true }
);

savedSearchSchema.index({ user: 1, createdAt: -1 });
savedSearchSchema.index({ paused: 1 });

export default mongoose.model('SavedSearch', savedSearchSchema);
