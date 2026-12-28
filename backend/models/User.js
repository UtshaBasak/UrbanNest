import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { LANGUAGES } from '../i18n/index.js';
import { EMAIL_GROUPS } from '../utils/notices.js';
import { isSealed, openPhone, sealPhone } from '../utils/sealedPhone.js';

// Tests create many accounts, so they use the cheapest hash
const HASH_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/, 'Please enter a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters long'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      // Encrypted when the site has a key for it, see utils/sealedPhone.js. Reading a document opens
      // it; whatever reads with lean() goes through presentUser().
      set: sealPhone,
      get: openPhone,
      validate: {
        // The check may get the number or its encrypted form. One that cannot be opened is left alone.
        validator: (value) =>
          /^\+?\d{1,16}$/.test(openPhone(value)) || (isSealed(value) && !openPhone(value)),
        message: 'Please enter a valid phone number',
      },
    },
    // False for someone who joined with Google and has not chosen a password. Missing means true.
    passwordSet: { type: Boolean },
    // Google's own number for this person, once they have signed in with Google
    googleId: { type: String },
    // Sign-ins from before this moment stop working
    passwordChangedAt: { type: Date },
    // Sign-ins from before this no longer work
    signedOutAt: { type: Date },
    role: {
      type: String,
      enum: ['admin', 'owner', 'tenant'],
      default: 'tenant',
    },
    // The language of notices and emails; the site sets it to the one in use
    language: { type: String, enum: LANGUAGES, default: 'en' },
    // Set once a link sent to the address was opened. Notices are only emailed after that.
    emailConfirmedAt: { type: Date, default: null },
    // Groups of notices (utils/notices.js) this person does not want by email
    mutedEmails: [{ type: String, enum: EMAIL_GROUPS }],
    // Set by an administrator who checked an owner. A new name, phone or role takes it away.
    verifiedAt: { type: Date, default: null },
    profileImage: {
      type: String,
      default: '',
    },
    favourites: [
      {
        itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
        itemType: { type: String, enum: ['owner', 'property'], required: true },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    // People this person does not want to hear from
    blocked: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Only accounts that have one; sparse indexes would still clash on null
userSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } }
);

// Hash password before saving
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;

  this.password = await bcrypt.hash(this.password, HASH_ROUNDS);
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove password from JSON output
userSchema.methods.toJSON = function () {
  const userObject = this.toObject();
  delete userObject.password;
  return userObject;
};

export default mongoose.model('User', userSchema);
