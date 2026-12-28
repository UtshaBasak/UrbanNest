import crypto from 'node:crypto';
import Property from '../models/Property.js';
import PropertyView from '../models/PropertyView.js';
import User from '../models/User.js';
import Watch from '../models/Watch.js';
import { notify } from './notify.js';

const today = () => new Date().toISOString().slice(0, 10);

/** Count a look at a listing, once per person and day. */
export const countView = async (property, visitor) => {
  const key = crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update([today(), property, visitor].join('|'))
    .digest('base64url');
  try {
    await PropertyView.create({ key, property });
  } catch (err) {
    if (err.code === 11000) return;
    throw err;
  }
  // The address of a stored photo holds the date of the last change, which this is not
  await Property.updateOne({ _id: property }, { $inc: { views: 1 } }, { timestamps: false });
};

const savedBy = (property) => ({
  role: 'tenant',
  isActive: true,
  favourites: { $elemMatch: { itemType: 'property', itemId: property } },
});

export const countSaves = (property) => User.countDocuments(savedBy(property));

/**
 * Tell those who saved a listing that it costs less. Only below the lowest rent they were told
 * before, so that raising and lowering it again and again brings nobody any news.
 */
export const announceLowerRent = async (id, before) => {
  const property = await Property.findOneAndUpdate(
    {
      _id: id,
      price: { $lt: before },
      $or: [{ toldPrice: null }, { $expr: { $lt: ['$price', '$toldPrice'] } }],
    },
    [{ $set: { toldPrice: '$price' } }],
    { timestamps: false, updatePipeline: true, projection: 'title price' }
  ).lean();
  if (!property) return;
  for (const user of await User.distinct('_id', savedBy(id))) {
    await notify({
      user,
      type: 'rent_lowered',
      params: { home: property.title, price: property.price, before },
      link: `/properties/${id}`,
      meta: { propertyId: id },
    });
  }
};

/**
 * Tell people that a listing they wait for is free. A listing becomes free in many ways, so this
 * looks at what is free now instead of at each of them. Taking the entry away comes first: whoever
 * takes it, among several servers, is the one that sends the news.
 */
export const tellWhoWaits = async () => {
  const free = await Property.find({
    _id: { $in: await Watch.distinct('property') },
    isActive: true,
    availabilityStatus: 'Available',
  })
    .select('title')
    .lean();
  for (const { _id: property, title } of free) {
    let waiting = await Watch.findOneAndDelete({ property }).lean();
    while (waiting) {
      await notify({
        user: waiting.user,
        type: 'home_free',
        params: { home: title },
        link: `/properties/${property}`,
        meta: { propertyId: property },
      });
      waiting = await Watch.findOneAndDelete({ property }).lean();
    }
  }
};
