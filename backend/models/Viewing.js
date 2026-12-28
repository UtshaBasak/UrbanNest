import mongoose from 'mongoose';

// A time an owner offers to show a home. It is open until a tenant takes it.
const viewingSchema = new mongoose.Schema(
  {
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startsAt: { type: Date, required: true },
    status: { type: String, enum: ['open', 'booked', 'cancelled'], default: 'open' },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    note: { type: String, maxlength: 500 },
    bookedAt: { type: Date, default: null },
    // Set by whichever process sends the reminder, before it does, so it is sent once
    remindedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

viewingSchema.index({ property: 1, startsAt: 1 });
viewingSchema.index({ owner: 1, startsAt: 1 });
viewingSchema.index({ tenant: 1, startsAt: 1 });
viewingSchema.index({ status: 1, startsAt: 1 });

export default mongoose.model('Viewing', viewingSchema);
