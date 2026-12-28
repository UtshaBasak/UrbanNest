import mongoose from 'mongoose';

// An owner asking an administrator to check who they are. It holds a note and never a document:
// administrators do the check by phone or in person.
const verificationRequestSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    note: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    decisionNote: { type: String, maxlength: 1000 },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// One waiting request per owner, also when two arrive at the same moment
verificationRequestSchema.index(
  { owner: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);
verificationRequestSchema.index({ status: 1, createdAt: 1 });

export default mongoose.model('VerificationRequest', verificationRequestSchema);
