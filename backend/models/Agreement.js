import mongoose from 'mongoose';

// What the owner and the tenant of a booking agreed on. Names, home, dates and rent are copied in, so
// the text stays what both of them read, whatever changes elsewhere later.
const agreementSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
    },
    status: { type: String, enum: ['draft', 'sent', 'agreed'], default: 'draft' },
    // Goes up with every change, so nobody can agree to a text other than the one they read
    version: { type: Number, default: 1 },
    ownerName: { type: String, required: true },
    tenantName: { type: String, required: true },
    home: { type: String, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    monthlyRent: { type: Number, required: true, min: 0 },
    deposit: { type: Number, default: 0, min: 0 },
    noticeDays: { type: Number, default: 30, min: 0, max: 365 },
    // What the property may be used for: living, a shop, a warehouse
    purpose: { type: String, maxlength: 300, default: '' },
    bills: { type: String, maxlength: 1000, default: '' },
    rules: { type: String, maxlength: 4000, default: '' },
    ownerConfirmedAt: { type: Date, default: null },
    tenantConfirmedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Agreement', agreementSchema);
