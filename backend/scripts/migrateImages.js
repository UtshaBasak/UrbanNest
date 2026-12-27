import '../config/env.js';
import mongoose from 'mongoose';
import { isCloudinaryOn, storeImages } from '../config/cloudinary.js';
import Property from '../models/Property.js';
import User from '../models/User.js';

// Moves photos that are still inside the database to Cloudinary. Safe to run again: it only touches
// what is left.
//   npm run migrate:images -- --dry-run    counts them and changes nothing
//   npm run migrate:images
const dryRun = process.argv.includes('--dry-run');
const INLINE = /^data:/;

const migrate = async (Model, field, ownerOf) => {
  let moved = 0;
  // One document at a time: together the photos can be larger than the memory
  for (const { _id } of await Model.find({ [field]: INLINE })
    .select('_id')
    .lean()) {
    const doc = await Model.findById(_id).lean();
    const before = [doc[field]].flat();
    const count = before.filter((image) => INLINE.test(image)).length;
    if (dryRun) {
      moved += count;
      continue;
    }
    let after;
    try {
      after = await storeImages(before, ownerOf(doc));
    } catch {
      console.error(`Skipped ${Model.modelName} ${_id}: one of its photos was refused`);
      process.exitCode = 1;
      continue;
    }
    // Only if nobody changed the photos in the meantime
    await Model.updateOne(
      { _id, updatedAt: doc.updatedAt },
      { $set: { [field]: Array.isArray(doc[field]) ? after : after[0] } }
    );
    moved += count;
  }
  return moved;
};

try {
  if (!isCloudinaryOn())
    throw new Error('Set the three CLOUDINARY_ settings in backend/.env first');
  await mongoose.connect(process.env.MONGO_URI);
  const listings = await migrate(Property, 'images', (doc) => doc.owner);
  const profiles = await migrate(User, 'profileImage', (doc) => doc._id);
  const verb = dryRun ? 'would move' : 'moved';
  console.log(`${verb} ${listings} listing photo(s) and ${profiles} profile photo(s)`);
} catch (error) {
  console.error('Stopped:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
