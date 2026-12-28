import mongoose from 'mongoose';
import { FINDINGS } from '../utils/moderationRules.js';

export const REPORT_KINDS = ['listing', 'review'];

// A listing or review that an administrator is asked to look at, by a member or by the site itself. Reports of conversations are
// in models/Report.js.
const contentReportSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: REPORT_KINDS, required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true },
    source: { type: String, enum: ['member', 'system'], default: 'member' },
    // Of a member
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reason: { type: String, maxlength: 1000 },
    // Of the site: what it found, and a hash of the text it found it in
    findings: { type: [String], enum: FINDINGS, default: undefined },
    textHash: { type: String },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    closedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// One open report of the same thing per person, and one by the site
contentReportSchema.index(
  { target: 1, reporter: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } }
);
contentReportSchema.index({ status: 1, createdAt: 1 });
contentReportSchema.index({ reporter: 1, createdAt: -1 });

export default mongoose.model('ContentReport', contentReportSchema);
