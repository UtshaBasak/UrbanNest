import mongoose from 'mongoose';

export const PAYMENT_METHODS = ['cash', 'bkash', 'nagad', 'rocket', 'bank', 'other'];

// One period of thirty days in a stay. It exists once a reminder went out or the owner marked it as
// paid; until then it is only worked out from the booking. No money moves through UrbanNest.
const rentPaymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    index: { type: Number, required: true, min: 0 },
    from: { type: Date, required: true },
    to: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['due', 'paid', 'confirmed'], default: 'due' },
    method: { type: String, enum: PAYMENT_METHODS },
    paidOn: { type: Date },
    note: { type: String, maxlength: 300 },
    confirmedAt: { type: Date },
  },
  { timestamps: true }
);

// Also what makes sure that a reminder is sent once
rentPaymentSchema.index({ booking: 1, index: 1 }, { unique: true });

export default mongoose.model('RentPayment', rentPaymentSchema);
