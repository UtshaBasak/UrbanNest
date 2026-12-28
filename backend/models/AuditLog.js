import mongoose from 'mongoose';

const KEEP_DAYS = 365;

// What administrators did, for a year. The site only ever adds to it.
const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: { type: String, required: true },
    action: { type: String, required: true },
    target: { type: mongoose.Schema.Types.ObjectId },
    // The name or title at that moment. Removed when the person deletes their account.
    label: { type: String },
    details: { type: String, maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: KEEP_DAYS * 24 * 60 * 60 });
auditLogSchema.index({ target: 1 });

export default mongoose.model('AuditLog', auditLogSchema);
