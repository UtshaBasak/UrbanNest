import { translate } from '../i18n/index.js';

// Everything UrbanNest tells people, by type. A notification keeps its type and the names, dates and
// amounts in it, so it can be read in either language, whatever language it was sent in.
const NOTICES = {
  booking_requested: ['New booking request', '{name} asked to book {home}, {start} to {end}.'],
  booking_approved: ['Booking approved', 'Your booking for {home} was approved, {start} to {end}.'],
  booking_declined: ['Booking declined', 'Your booking for {home} was declined.'],
  booking_declined_reason: ['Booking declined', 'Your booking for {home} was declined: {reason}'],
  booking_cancelled: ['Booking cancelled', '{name} cancelled their booking for {home}.'],
  leave_requested: ['New leave request', '{name} asked to leave {home} early.'],
  leave_approved: ['Leave request approved', 'Your leave was approved. Your stay ends on {end}.'],
  leave_declined: ['Leave request declined', 'Your leave request was declined.'],
  leave_declined_note: ['Leave request declined', 'Your leave request was declined. Note: {note}'],
  review_received: ['New review', '{name} gave {home} {rating} out of 5.'],
  rating_received: ['New rating', '{name} rated you {rating} out of 5.'],
};

export const NOTICE_TEXTS = Object.values(NOTICES).flat();

/** The title and message of a notice in a language. Notifications from before types keep theirs. */
export const writeNotice = ({ type, params, title, message }, language) => {
  const texts = NOTICES[type];
  if (!texts) return { title, message };
  return {
    title: translate(language, texts[0], params),
    message: translate(language, texts[1], params),
  };
};
