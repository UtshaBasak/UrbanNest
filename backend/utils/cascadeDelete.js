import AccountSafety from '../models/AccountSafety.js';
import SignInCode from '../models/SignInCode.js';
import AccountToken from '../models/AccountToken.js';
import User from '../models/User.js';
import Property from '../models/Property.js';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import Notification from '../models/Notification.js';
import UserRating from '../models/UserRating.js';
import SavedSearch from '../models/SavedSearch.js';
import VerificationRequest from '../models/VerificationRequest.js';
import LeaveRequest from '../models/LeaveRequest.js';
import { removeUnusedImages } from './photoStorage.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import AuditLog from '../models/AuditLog.js';
import Agreement from '../models/Agreement.js';
import RentPayment from '../models/RentPayment.js';
import ContentReport from '../models/ContentReport.js';
import PropertyView from '../models/PropertyView.js';
import Watch from '../models/Watch.js';
import Invite from '../models/Invite.js';
import Report from '../models/Report.js';
import Viewing from '../models/Viewing.js';
import { closeLive } from './live.js';
import { closeViewings, releaseViewings } from './viewings.js';
import { runInTransaction } from './transaction.js';

// All helpers below must be called inside a MongoDB transaction (session.withTransaction).
// Operations run sequentially: a transaction session does not support parallel operations.

// Hard-delete bookings with everything that hangs on them.
const deleteBookingsCascade = async (bookingIds, session) => {
  if (!bookingIds.length) return;
  const booking = { $in: bookingIds };
  const conversation = {
    $in: await Conversation.find({ booking }).session(session).distinct('_id'),
  };
  await Report.deleteMany({ conversation }).session(session);
  await Message.deleteMany({ conversation }).session(session);
  await Conversation.deleteMany({ booking }).session(session);
  await Agreement.deleteMany({ booking }).session(session);
  await RentPayment.deleteMany({ booking }).session(session);
  await LeaveRequest.deleteMany({ booking }).session(session);
  await Booking.deleteMany({ _id: booking }).session(session);
};

// Hard-delete properties together with their bookings, leave requests, reviews and favourites.
const deletePropertiesCascade = async (propertyIds, session) => {
  if (!propertyIds.length) return;

  const bookingIds = await Booking.find({ property: { $in: propertyIds } })
    .session(session)
    .distinct('_id');
  await deleteBookingsCascade(bookingIds, session);
  await Viewing.deleteMany({ property: { $in: propertyIds } }).session(session);
  const property = { $in: propertyIds };
  const reviews = await Review.find({ property }).session(session).distinct('_id');
  await ContentReport.deleteMany({ target: { $in: [...propertyIds, ...reviews] } }).session(
    session
  );
  await Watch.deleteMany({ property }).session(session);
  await PropertyView.deleteMany({ property }).session(session);
  await Review.deleteMany({ property }).session(session);
  await User.updateMany(
    { 'favourites.itemId': { $in: propertyIds } },
    { $pull: { favourites: { itemId: { $in: propertyIds } } } }
  ).session(session);
  await Property.deleteMany({ _id: { $in: propertyIds } }).session(session);
};

// Hard-delete a user together with every document that references them.
const deleteUserCascade = async (user, session) => {
  const userId = user._id;

  // Look up properties regardless of the current role: an owner may have switched to tenant
  const propertyIds = await Property.find({ owner: userId }).session(session).distinct('_id');
  await deletePropertiesCascade(propertyIds, session);

  // Homes this person lives in now are free again once their bookings are gone
  const now = new Date();
  const homes = await Booking.find({
    tenant: userId,
    status: 'approved',
    startDate: { $lte: now },
    endDate: { $gt: now },
  })
    .session(session)
    .distinct('property');
  await Property.updateMany(
    { _id: { $in: homes }, availabilityStatus: 'Booked' },
    { $set: { availabilityStatus: 'Available' } }
  ).session(session);

  // The user's own bookings as a tenant, plus any leave requests attached to them
  const tenantBookingIds = await Booking.find({ tenant: userId }).session(session).distinct('_id');
  await deleteBookingsCascade(tenantBookingIds, session);
  await LeaveRequest.deleteMany({ $or: [{ tenant: userId }, { owner: userId }] }).session(session);

  // Times this person had taken in the future are open again by now; see releaseViewings
  await Viewing.deleteMany({ $or: [{ owner: userId }, { tenant: userId }] }).session(session);
  const reviews = await Review.find({ tenant: userId }).session(session).distinct('_id');
  await ContentReport.deleteMany({
    $or: [{ reporter: userId }, { target: { $in: reviews } }],
  }).session(session);
  await Watch.deleteMany({ user: userId }).session(session);
  await Review.deleteMany({ tenant: userId }).session(session);
  await Notification.deleteMany({ user: userId }).session(session);
  await AccountToken.deleteMany({ user: userId }).session(session);
  await AccountSafety.deleteMany({ user: userId }).session(session);
  await Invite.deleteMany({ from: userId }).session(session);
  await SignInCode.deleteMany({ user: userId }).session(session);
  await SavedSearch.deleteMany({ user: userId }).session(session);
  await VerificationRequest.deleteMany({ owner: userId }).session(session);
  await UserRating.deleteMany({ $or: [{ rater: userId }, { ratee: userId }] }).session(session);

  // The activity log keeps what was done, without the name of someone who is gone
  await AuditLog.updateMany({ target: userId }, { $unset: { label: 1 } }).session(session);
  await User.updateMany({ blocked: userId }, { $pull: { blocked: userId } }).session(session);
  // Remove this user from other users' favourites
  await User.updateMany(
    { 'favourites.itemId': userId },
    { $pull: { favourites: { itemId: userId } } }
  ).session(session);

  await User.deleteOne({ _id: userId }).session(session);
};

const imagesOf = async (filter) => (await Property.distinct('images', filter)).filter(Boolean);

/** Erase a person with everything of theirs, then their stored photos. */
export const deletePerson = async (userId) => {
  const { profileImage } = await User.findById(userId).select('profileImage').lean();
  const images = await imagesOf({ owner: userId });
  await releaseViewings(userId);
  await closeViewings(await Property.distinct('_id', { owner: userId }));
  await runInTransaction((session) => deleteUserCascade({ _id: userId }, session));
  closeLive(userId);
  await removeUnusedImages([...images, profileImage], userId);
};

/** Erase one booking with its messages and requests. */
export const eraseBooking = (bookingId) =>
  runInTransaction((session) => deleteBookingsCascade([bookingId], session));

/** Erase one listing with its bookings and reviews, then its stored photos. */
export const deleteListing = async ({ _id, owner }) => {
  const images = await imagesOf({ _id });
  await closeViewings([_id]);
  await runInTransaction((session) => deletePropertiesCascade([_id], session));
  await removeUnusedImages(images, owner);
};
