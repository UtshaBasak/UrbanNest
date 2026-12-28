import mongoose from 'mongoose';

// Small facts about this database that every server on it has to agree on
const siteMarkSchema = new mongoose.Schema({
  _id: String,
  value: { type: String, required: true },
});

export default mongoose.model('SiteMark', siteMarkSchema);
