import '../config/env.js';
import mongoose from 'mongoose';
import Property from '../models/Property.js';
import { generatePropertyId } from '../utils/propertyId.js';

// Gives a public ID to listings created before listings had one:
//   npm run migrate:property-ids
const assignPropertyIds = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const missing = await Property.find({ propertyId: { $in: [null, ''] } }).select('title');
  for (const { _id, title } of missing) {
    const propertyId = generatePropertyId();
    await Property.updateOne({ _id }, { $set: { propertyId } });
    console.log(`${propertyId}  ${title || _id}`);
  }
  console.log(`${missing.length} listing(s) updated`);
};

try {
  await assignPropertyIds();
} catch (error) {
  console.error('Could not assign property IDs:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
