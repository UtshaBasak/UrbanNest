import mongoose from 'mongoose';

export const REPORT_KINDS = ['listing', 'review'];

// A listing or review that a member asks an administrator to look at. Reports of conversations are
// in models/Report.js.
const contentReportSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: REPORT_KINDS, required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    closedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// One open report of the same thing per person
contentReportSchema.index(
  { target: 1, reporter: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } }
);
contentReportSchema.index({ status: 1, createdAt: 1 });
contentReportSchema.index({ reporter: 1, createdAt: -1 });

export default mongoose.model('ContentReport', contentReportSchema);
