import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    // The rent of the listing when the booking was made. Older bookings have none: see utils/rent.js
    monthlyRent: {
      type: Number,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled', 'completed'],
      default: 'pending',
    },
    message: {
      type: String,
      maxlength: 500,
    },
    // People who removed it from their own history. The other side still has it.
    hiddenFor: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    rejectionReason: {
      type: String,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

// Validate date range
bookingSchema.pre('validate', function () {
  // Only check dates when they are set or changed, so existing bookings that have
  // already started can still be cancelled, decided or shortened
  const datesChanged = this.isNew || this.isModified('startDate') || this.isModified('endDate');
  if (datesChanged && this.startDate >= this.endDate) {
    this.invalidate('endDate', 'End date must be after start date');
  }

  // New bookings cannot start in the past (same-day bookings are allowed)
  if (this.isNew || this.isModified('startDate')) {
    const startDay = new Date(this.startDate);
    startDay.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (startDay < today) {
      this.invalidate('startDate', 'Start date cannot be in the past');
    }
  }
});

bookingSchema.index({ property: 1, status: 1, startDate: 1, endDate: 1 });
bookingSchema.index({ tenant: 1, createdAt: -1 });

export default mongoose.model('Booking', bookingSchema);
