import RentPayment from '../models/RentPayment.js';
import User from '../models/User.js';
import { formatDate, toLanguage } from '../i18n/index.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { notify } from '../utils/notify.js';
import { loadParties } from '../utils/parties.js';
import { createPdf } from '../utils/pdf.js';
import { monthlyRentOf, rentLink, rentPeriods } from '../utils/rent.js';

const STAYS = ['approved', 'completed', 'cancelled'];
const METHOD_NAMES = {
  cash: 'Cash',
  bkash: 'bKash',
  nagad: 'Nagad',
  rocket: 'Rocket',
  bank: 'Bank transfer',
  other: 'Other',
};

// A stay's periods, with what is recorded about each. Recorded payments stay, even when the stay
// was shortened or cancelled later.
const loadRent = async (req) => {
  const parties = await loadParties(req.params.bookingId, req.user._id);
  const { booking } = parties;
  if (!STAYS.includes(booking.status)) throw badRequest('This booking has no rent to record');
  const records = await RentPayment.find({ booking: booking._id }).lean();
  const byIndex = new Map(records.map((record) => [record.index, record]));
  const planned = booking.status === 'cancelled' ? [] : rentPeriods(booking);
  const periods = planned.map((period) => {
    const record = byIndex.get(period.index);
    return record && record.status !== 'due' ? record : { ...period, status: 'due' };
  });
  const extra = records.filter(
    ({ index, status }) => status !== 'due' && !planned.some((period) => period.index === index)
  );
  return {
    ...parties,
    periods: [...periods, ...extra].sort((a, b) => a.index - b.index),
  };
};

const pickPeriod = ({ periods }, req) => {
  const period = periods.find(({ index }) => index === Number(req.params.index));
  if (!period) throw notFound('Rent period');
  return period;
};

const present = ({ index, from, to, amount, status, method, paidOn, note, confirmedAt }) => ({
  ...{ index, from, to, amount, status, method, paidOn, note, confirmedAt },
});

// GET /api/rent/:bookingId (its two people)
export const getRent = async (req, res) => {
  const { booking, periods, isTenant, other } = await loadRent(req);
  const person = await User.findById(other).select('name').lean();
  const sum = (statuses) =>
    periods
      .filter(({ status }) => statuses.includes(status))
      .reduce((total, { amount }) => total + amount, 0);
  res.json({
    data: {
      booking,
      other: person,
      isTenant,
      monthlyRent: monthlyRentOf(booking),
      paid: sum(['paid', 'confirmed']),
      open: sum(['due']),
      periods: periods.map(present),
    },
  });
};

// PUT /api/rent/:bookingId/:index/paid (owner)
export const markPaid = async (req, res) => {
  const rent = await loadRent(req);
  if (rent.isTenant) throw forbidden('Only the owner can do this');
  const { index, from, to, amount, status } = pickPeriod(rent, req);
  if (status === 'confirmed') throw conflict('The tenant has confirmed this payment already');
  const paidOn = req.body.paidOn ? new Date(req.body.paidOn) : new Date();
  if (paidOn > new Date()) throw badRequest('The day of payment cannot be in the future');

  const { booking } = rent;
  const record = await RentPayment.findOneAndUpdate(
    { booking: booking._id, index, status: { $ne: 'confirmed' } },
    {
      $set: {
        from,
        to,
        amount: req.body.amount ?? amount,
        method: req.body.method,
        note: req.body.note || '',
        paidOn,
        status: 'paid',
      },
    },
    { upsert: true, returnDocument: 'after' }
  ).lean();
  if (status === 'due') {
    await notify({
      user: rent.tenant,
      type: 'rent_paid',
      params: { name: req.user.name, amount: record.amount, home: booking.property.title },
      link: rentLink(booking._id),
      meta: { bookingId: booking._id },
    });
  }
  res.json({ message: 'Marked as paid', data: { period: present(record) } });
};

// DELETE /api/rent/:bookingId/:index/paid (owner): a mistake, before the tenant confirmed it
export const undoPaid = async (req, res) => {
  const rent = await loadRent(req);
  if (rent.isTenant) throw forbidden('Only the owner can do this');
  const { index } = pickPeriod(rent, req);
  // The record stays, so no second reminder goes out
  const { matchedCount } = await RentPayment.updateOne(
    { booking: rent.booking._id, index, status: 'paid' },
    { $set: { status: 'due' }, $unset: { method: 1, paidOn: 1, note: 1 } }
  );
  if (!matchedCount) throw conflict('This payment can no longer be changed');
  res.json({ message: 'No longer marked as paid' });
};

// PUT /api/rent/:bookingId/:index/confirm (tenant)
export const confirmPaid = async (req, res) => {
  const rent = await loadRent(req);
  if (!rent.isTenant) throw forbidden('Only the tenant can do this');
  const { index } = pickPeriod(rent, req);
  const record = await RentPayment.findOneAndUpdate(
    { booking: rent.booking._id, index, status: 'paid' },
    { $set: { status: 'confirmed', confirmedAt: new Date() } }
  ).lean();
  if (!record) throw conflict('The owner has not marked this as paid');
  await notify({
    user: rent.owner,
    type: 'rent_confirmed',
    params: { name: req.user.name, amount: record.amount, home: rent.booking.property.title },
    link: rentLink(rent.booking._id),
    meta: { bookingId: rent.booking._id },
  });
  res.json({ message: 'Payment confirmed' });
};

// GET /api/rent/:bookingId/:index/receipt (its two people): a PDF. `language` is in the address,
// because a download link cannot set a header.
export const getReceipt = async (req, res) => {
  const rent = await loadRent(req);
  const period = pickPeriod(rent, req);
  if (period.status !== 'confirmed') {
    throw conflict('There is a receipt once both sides have confirmed');
  }
  const [tenant, owner] = await Promise.all(
    [rent.tenant, rent.owner].map((id) => User.findById(id).select('name').lean())
  );
  const language = toLanguage(req.query.language || req.language);
  const { property, _id } = rent.booking;
  const number = `${String(_id).slice(-8).toUpperCase()}-${period.index + 1}`;
  const { say, ...pdf } = createPdf({ language, title: 'Rent receipt' });
  pdf.rows([
    [say('Receipt number'), number],
    [say('Property'), `${property.title}, ${property.location}`],
    [say('Owner'), owner?.name],
    [say('Tenant'), tenant?.name],
    [say('For the time'), say('{start} to {end}', { start: period.from, end: period.to })],
    [say('Amount'), say('৳{amount}', { amount: period.amount })],
    [say('Paid on'), formatDate(period.paidOn, language)],
    [say('Paid by'), period.method && say(METHOD_NAMES[period.method])],
    [say('Note'), period.note],
  ]);
  pdf.heading(say('Confirmed by both'));
  pdf.paragraph(
    say('The owner marked this rent as received, and the tenant confirmed it on {date}.', {
      date: period.confirmedAt,
    })
  );
  pdf.paragraph(
    say(
      'UrbanNest keeps this record for the owner and the tenant. It takes no part in the payment and has not checked it.'
    ),
    { muted: true }
  );
  pdf.send(res, `urbannest-receipt-${number}.pdf`);
};
