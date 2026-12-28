import Booking from '../models/Booking.js';
import LeaveRequest from '../models/LeaveRequest.js';
import { updatePropertyAvailability } from '../utils/bookingLifecycle.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { audit } from '../utils/audit.js';
import { notify } from '../utils/notify.js';
import { pickFilter, requireId } from '../utils/request.js';

const STATUSES = LeaveRequest.schema.path('status').enumValues;
export const CONDITIONS = LeaveRequest.schema.path('condition').enumValues.filter(Boolean);
const LINK = '/leave-requests';
const MAX_LISTED = 200;

const endOfMonth = (date, monthsAhead) =>
  new Date(date.getFullYear(), date.getMonth() + 1 + monthsAhead, 0, 23, 59, 59, 999);

// The day the stay ends under the owner's condition, and never later than it was booked for
export const computeEndDate = (condition, bookedUntil, now = new Date()) => {
  const chosen = {
    immediate: now,
    end_of_month: endOfMonth(now, 0),
    end_of_next_month: endOfMonth(now, 1),
    end_of_current_booking: bookedUntil,
  }[condition];
  return chosen < bookedUntil ? chosen : bookedUntil;
};

// POST /api/leave-requests (tenant)
export const createLeaveRequest = async (req, res) => {
  const bookingId = requireId(req.body.bookingId, 'booking');
  const booking = await Booking.findById(bookingId).populate('property', 'owner title').lean();
  if (!booking?.property) throw notFound('Booking');
  if (String(booking.tenant) !== String(req.user._id)) throw forbidden();
  if (booking.status !== 'approved')
    throw badRequest('Only an approved booking can be ended early');
  if (await LeaveRequest.exists({ booking: booking._id, status: 'pending' })) {
    throw conflict('You already have a request waiting for this booking');
  }

  const leaveRequest = await LeaveRequest.create({
    booking: booking._id,
    tenant: req.user._id,
    owner: booking.property.owner,
    message: req.body.message,
  });
  await notify({
    user: booking.property.owner,
    type: 'leave_requested',
    params: { name: req.user.name, home: booking.property.title },
    link: LINK,
    meta: { bookingId: booking._id, leaveRequestId: leaveRequest._id },
  });
  res.status(201).json({ message: 'Leave request sent', data: { leaveRequest } });
};

// GET /api/leave-requests/my: a tenant's or owner's own, or all for an administrator
export const listMyLeaveRequests = async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { [req.user.role]: req.user._id };
  const status = pickFilter(req.query.status, STATUSES, 'status');
  if (status) filter.status = status;

  const leaveRequests = await LeaveRequest.find(filter)
    .populate('tenant owner', 'name')
    .populate({
      path: 'booking',
      select: 'startDate endDate status property',
      populate: { path: 'property', select: 'title location' },
    })
    .sort({ createdAt: -1 })
    .limit(MAX_LISTED)
    .lean();
  res.json({ data: { leaveRequests } });
};

// PUT /api/leave-requests/:id/decision (the owner it was sent to, admin)
export const decideLeaveRequest = async (req, res) => {
  const { decision, condition = 'end_of_month', note = '' } = req.body;
  const leaveRequest = await LeaveRequest.findById(req.params.id);
  if (!leaveRequest) throw notFound('Leave request');
  if (req.user.role !== 'admin' && String(leaveRequest.owner) !== String(req.user._id)) {
    throw forbidden();
  }
  if (leaveRequest.status !== 'pending') throw conflict('This request has already been decided');
  const meta = { leaveRequestId: leaveRequest._id, bookingId: leaveRequest.booking };

  if (decision === 'reject') {
    leaveRequest.set({ status: 'rejected', decisionNote: note });
    await leaveRequest.save();
    await notify({
      user: leaveRequest.tenant,
      type: note ? 'leave_declined_note' : 'leave_declined',
      params: { note },
      link: LINK,
      meta,
    });
    await audit(req, 'leave_decided', { target: leaveRequest._id, details: 'declined' });
    return res.json({ message: 'Request declined', data: { leaveRequest } });
  }

  const booking = await Booking.findById(leaveRequest.booking);
  if (!booking) throw conflict('The booking for this request no longer exists');
  if (booking.status !== 'approved') {
    throw conflict('This booking is not under way any more, so there is nothing left to end');
  }

  // Change the booking first: if that fails, the request must not read as approved
  const now = new Date();
  const effectiveEndDate = computeEndDate(condition, booking.endDate, now);
  if (effectiveEndDate <= booking.startDate) {
    booking.status = 'cancelled'; // the stay had not begun
  } else {
    booking.endDate = effectiveEndDate;
    if (effectiveEndDate <= now) booking.status = 'completed';
  }
  await booking.save();
  await updatePropertyAvailability(booking.property);

  leaveRequest.set({ status: 'approved', condition, decisionNote: note, effectiveEndDate });
  await leaveRequest.save();
  await notify({
    user: leaveRequest.tenant,
    type: 'leave_approved',
    params: { end: effectiveEndDate },
    link: LINK,
    meta,
  });
  await audit(req, 'leave_decided', { target: leaveRequest._id, details: condition });
  return res.json({ message: 'Request approved', data: { leaveRequest } });
};
