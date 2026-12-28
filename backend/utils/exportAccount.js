import Agreement from '../models/Agreement.js';
import Booking from '../models/Booking.js';
import ContentReport from '../models/ContentReport.js';
import Conversation from '../models/Conversation.js';
import LeaveRequest from '../models/LeaveRequest.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import Property from '../models/Property.js';
import RentPayment from '../models/RentPayment.js';
import Review from '../models/Review.js';
import SavedSearch from '../models/SavedSearch.js';
import User from '../models/User.js';
import UserRating from '../models/UserRating.js';
import VerificationRequest from '../models/VerificationRequest.js';
import Viewing from '../models/Viewing.js';
import Watch from '../models/Watch.js';
import { PROPERTY_SELECT, presentProperty } from './images.js';
import { openPhone } from './sealedPhone.js';
import { siteUrl } from '../config/env.js';

const list = (query, fields) => query.select(`${fields} -_id`).lean();

/**
 * Everything a person has put on the site, field by field. Of other people it holds no more than the
 * name on an agreement: not their contact details, and not the messages they wrote.
 */
export const exportAccount = async (id) => {
  const listings = await Property.find({ owner: id }).select(PROPERTY_SELECT).lean();
  const bookings = await Booking.find({
    $or: [{ tenant: id }, { property: { $in: listings.map(({ _id }) => _id) } }],
  })
    .select('property tenant startDate endDate status totalAmount monthlyRent message createdAt')
    .populate('property', 'title location')
    .lean();
  const booking = { $in: bookings.map(({ _id }) => _id) };
  const conversations = await Conversation.distinct('_id', {
    $or: [{ tenant: id }, { owner: id }],
  });
  const account = await User.findById(id)
    .select('-_id name email phone role language emailConfirmedAt mutedEmails createdAt favourites')
    .lean();
  const site = siteUrl();
  return {
    about: 'Your data at UrbanNest. Dates are in UTC and amounts in Bangladeshi taka.',
    made: new Date(),
    account: { ...account, phone: openPhone(account.phone) },
    listings: listings.map((listing) => {
      const { _id, owner: _owner, images, ...rest } = presentProperty(listing);
      return {
        address: `${site}/properties/${_id}`,
        ...rest,
        photos: images.map((image) => (image.startsWith('/') ? site + image : image)),
      };
    }),
    bookings: bookings.map(({ _id: _booking, tenant, property, message, ...rest }) => {
      const isTenant = String(tenant) === String(id);
      return {
        as: isTenant ? 'tenant' : 'owner',
        property: property && { title: property.title, location: property.location },
        ...rest,
        ...(isTenant ? { message } : {}),
      };
    }),
    agreements: await list(
      Agreement.find({ booking }),
      'status home ownerName tenantName startDate endDate monthlyRent deposit noticeDays purpose ' +
        'bills rules ownerConfirmedAt tenantConfirmedAt'
    ),
    rent: await list(RentPayment.find({ booking }), 'from to amount status method paidOn note'),
    leaveRequests: await list(LeaveRequest.find({ tenant: id }), 'message status createdAt'),
    viewings: await list(
      Viewing.find({ $or: [{ owner: id }, { tenant: id }] }),
      'startsAt status createdAt'
    ),
    messagesYouSent: await list(
      Message.find({ conversation: { $in: conversations }, sender: id }).sort({ createdAt: 1 }),
      'text createdAt'
    ),
    reviewsYouWrote: await list(Review.find({ tenant: id }), 'rating comment reply createdAt'),
    answersYouWrote: await list(
      Review.find({
        property: { $in: listings.map(({ _id }) => _id) },
        'reply.text': { $ne: null },
      }),
      'reply'
    ),
    ratingsYouGave: await list(UserRating.find({ rater: id }), 'context rating comment createdAt'),
    ratingsYouGot: await list(UserRating.find({ ratee: id }), 'context rating comment createdAt'),
    savedSearches: await list(SavedSearch.find({ user: id }), 'name params paused createdAt'),
    placesYouWaitFor: await list(Watch.find({ user: id }), 'property createdAt'),
    reportsYouSent: await list(
      ContentReport.find({ reporter: id }),
      'kind reason status createdAt'
    ),
    ownerChecks: await list(VerificationRequest.find({ owner: id }), 'note status createdAt'),
    notifications: await list(
      Notification.find({ user: id }).sort({ createdAt: -1 }),
      'title message read createdAt'
    ),
  };
};
