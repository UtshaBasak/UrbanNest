import { translate } from '../i18n/index.js';

// Everything UrbanNest tells people, by type. A notification keeps its type and the names, dates and
// amounts in it, so it can be read in either language, whatever language it was sent in.
// The last item is the group, which people can switch off as emails.
const NOTICES = {
  booking_requested: [
    'New booking request',
    '{name} asked to book {home}, {start} to {end}.',
    'bookings',
  ],
  booking_approved: [
    'Booking approved',
    'Your booking for {home} was approved, {start} to {end}.',
    'bookings',
  ],
  booking_declined: ['Booking declined', 'Your booking for {home} was declined.', 'bookings'],
  booking_declined_reason: [
    'Booking declined',
    'Your booking for {home} was declined: {reason}',
    'bookings',
  ],
  booking_cancelled: [
    'Booking cancelled',
    '{name} cancelled their booking for {home}.',
    'bookings',
  ],
  leave_requested: [
    'New leave request',
    '{name} asked to end the rental of {home} early.',
    'bookings',
  ],
  leave_approved: [
    'Leave request approved',
    'Your request was approved. Your rental ends on {end}.',
    'bookings',
  ],
  leave_declined: ['Leave request declined', 'Your leave request was declined.', 'bookings'],
  leave_declined_note: [
    'Leave request declined',
    'Your leave request was declined. Note: {note}',
    'bookings',
  ],
  review_received: ['New review', '{name} gave {home} {rating} out of 5.', 'reviews'],
  rating_received: ['New rating', '{name} rated you {rating} out of 5.', 'reviews'],
  booking_cancelled_by_admin: [
    'Booking cancelled',
    'An administrator cancelled the booking for {home}: {reason}',
    'bookings',
  ],
  viewing_cancelled_by_admin: [
    'Viewing cancelled',
    'An administrator cancelled the visit to {home} on {time}.',
    'viewings',
  ],
  message_received: ['New message', '{name} wrote to you about {home}.', 'messages'],
  conversation_reported: [
    'A conversation was reported',
    '{name} asks an administrator to look at a conversation.',
    'account',
  ],
  rent_due: ['Rent is due soon', '৳{amount} for {home} is due on {date}.', 'rent'],
  rent_paid: [
    'Rent marked as paid',
    '{name} marked ৳{amount} for {home} as paid. Please confirm it.',
    'rent',
  ],
  rent_confirmed: ['Payment confirmed', '{name} confirmed ৳{amount} for {home}.', 'rent'],
  agreement_sent: [
    'An agreement to read',
    '{name} sent you the rental agreement for {home}.',
    'bookings',
  ],
  agreement_agreed: [
    'You have both agreed',
    '{name} confirmed the rental agreement for {home}.',
    'bookings',
  ],
  viewing_booked: [
    'Someone wants to see your property',
    '{name} will come to see {home} on {time}.',
    'viewings',
  ],
  viewing_cancelled_by_owner: [
    'Viewing cancelled',
    'The owner cancelled your visit to {home} on {time}.',
    'viewings',
  ],
  viewing_cancelled_by_tenant: [
    'Viewing cancelled',
    '{name} is not coming to see {home} on {time}. The time is open again.',
    'viewings',
  ],
  viewing_reminder: ['A viewing soon', '{home}, {location}: {time}.', 'viewings'],
  home_found: [
    'A new property for you',
    '{home}, ৳{price} a month, matches your search “{search}”.',
    'searches',
  ],
  home_free: ['Free again', '{home}, which you asked about, is available now.', 'saved'],
  rent_lowered: [
    'The rent went down',
    '{home}, which you saved, is ৳{price} a month now. It was ৳{before}.',
    'saved',
  ],
  review_answered: [
    'An answer to your review',
    '{name} answered your review of {home}.',
    'reviews',
  ],
  // About the account itself: always emailed
  welcome_tenant: [
    'Welcome, {name}',
    'Search by area, save what you like, and ask the owner to book. Here is how it works.',
    'account',
  ],
  welcome_owner: [
    'Welcome, {name}',
    'A few photos, a title and a rent are enough for your first listing.',
    'account',
  ],
  friend_joined: ['Your friend is here', '{name} joined UrbanNest.', 'announcements'],
  new_browser: [
    'A new sign-in to your account',
    'With {browser}. If it was not you, choose a new password in Settings now.',
    'account',
  ],
  password_changed: [
    'Your password was changed',
    'If it was not you, choose a new one with “Forgot your password?” now.',
    'account',
  ],
  two_step_on: [
    'Two-step sign-in is on',
    'From now on we email you a code each time you sign in.',
    'account',
  ],
  two_step_off: [
    'Two-step sign-in is off',
    'Your password alone is enough to sign in. If it was not you, change it now.',
    'account',
  ],
  listing_reported: [
    'A listing was reported',
    'Someone asks an administrator to look at {home}.',
    'account',
  ],
  review_reported: [
    'A review was reported',
    'Someone asks an administrator to look at a review of {home}.',
    'account',
  ],
  content_flagged: [
    'Something to look at',
    'The site noticed something in {home}. Please have a look.',
    'account',
  ],
  listing_removed: [
    'Your listing was taken down',
    'An administrator took {home} off the site: {reason}',
    'account',
  ],
  review_removed: [
    'Your review was removed',
    'An administrator removed your review of {home}: {reason}',
    'account',
  ],
  verification_requested: [
    'An owner asks to be checked',
    '{name} would like the verified badge.',
    'account',
  ],
  verification_approved: [
    'You are verified',
    'Your profile and listings now show the verified badge.',
    'account',
  ],
  verification_declined: [
    'Not verified yet',
    'We could not verify you this time. You can ask again.',
    'account',
  ],
  verification_declined_note: [
    'Not verified yet',
    'We could not verify you this time: {note}',
    'account',
  ],
};

export const EMAIL_GROUPS = [
  'announcements',
  'bookings',
  'messages',
  'rent',
  'reviews',
  'saved',
  'searches',
  'viewings',
];
export const groupOf = (type) => NOTICES[type]?.[2];

export const NOTICE_TEXTS = Object.values(NOTICES).flatMap(([title, message]) => [title, message]);

/** The title and message of a notice in a language. Notifications from before types keep theirs. */
export const writeNotice = ({ type, params, title, message }, language) => {
  const texts = NOTICES[type];
  if (!texts) return { title, message };
  return {
    title: translate(language, texts[0], params),
    message: translate(language, texts[1], params),
  };
};
