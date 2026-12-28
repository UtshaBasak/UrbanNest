import '../config/env.js';
import mongoose from 'mongoose';
import AccountSafety from '../models/AccountSafety.js';
import User from '../models/User.js';

// For someone who cannot get in because the site cannot send codes:
//   npm run two-step:off -- name@example.com
const email = (process.argv[2] || '').trim().toLowerCase();
try {
  if (!email) throw new Error('Give the address of the account');
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOne({ email }).select('_id').lean();
  if (!user) throw new Error('No account has this address');
  const { modifiedCount } = await AccountSafety.updateOne(
    { user: user._id },
    { $set: { twoStep: false } }
  );
  console.log(modifiedCount ? 'The second step is off' : 'The second step was already off');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
