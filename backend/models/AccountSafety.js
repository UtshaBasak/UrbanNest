import mongoose from 'mongoose';

// How one account is protected. Apart from the account itself, so that nothing that shows a person
// can show this by accident.
const accountSafetySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  // A code by email after the password
  twoStep: { type: Boolean, default: false },
  // Hashes of the browsers this person signed in with
  browsers: [{ _id: false, hash: { type: String, required: true }, seenAt: { type: Date } }],
  // Emails of each kind in the current hour, so that one account cannot use up what the site can send
  codes: { _id: false, since: { type: Date }, count: { type: Number } },
  alerts: { _id: false, since: { type: Date }, count: { type: Number } },
});

export default mongoose.model('AccountSafety', accountSafetySchema);
