import { toLanguage } from '../i18n/index.js';
import Agreement from '../models/Agreement.js';
import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import User from '../models/User.js';
import { conflict, forbidden, notFound } from '../utils/httpError.js';
import { notify } from '../utils/notify.js';
import { loadParties } from '../utils/parties.js';
import { createPdf } from '../utils/pdf.js';
import { monthlyRentOf } from '../utils/rent.js';

const CHOICES = ['purpose', 'deposit', 'noticeDays', 'bills', 'rules'];
const linkTo = (bookingId) => `/bookings/${bookingId}/agreement`;

// What the booking and the listing say, for a new text or a changed one
const readFacts = async ({ booking, tenant, owner }) => {
  const [tenantUser, ownerUser] = await Promise.all(
    [tenant, owner].map((id) => User.findById(id).select('name').lean())
  );
  const { title, location } = booking.property;
  return {
    ownerName: ownerUser.name,
    tenantName: tenantUser.name,
    home: `${title}, ${location}`,
    startDate: booking.startDate,
    endDate: booking.endDate,
    monthlyRent: monthlyRentOf(booking),
  };
};

// An owner usually wants the same rules again: the last text for this home, or for another of theirs
const readDefaults = async ({ booking, owner }) => {
  const latestFor = async (properties) => {
    const bookings = await Booking.distinct('_id', { property: { $in: properties } });
    return Agreement.findOne({ booking: { $in: bookings } })
      .select(CHOICES.join(' '))
      .sort({ updatedAt: -1 })
      .lean();
  };
  const sameProperty = await latestFor([booking.property._id]);
  const last = sameProperty || (await latestFor(await Property.distinct('_id', { owner })));
  return {
    // Only from this very property: another one may be let for something else
    purpose: sameProperty?.purpose ?? '',
    deposit: last?.deposit ?? monthlyRentOf(booking),
    noticeDays: last?.noticeDays ?? 30,
    bills: last?.bills ?? '',
    rules: last?.rules ?? '',
  };
};

// The tenant sees a text once the owner has sent it
const findFor = async ({ booking, isTenant }) => {
  const agreement = await Agreement.findOne({ booking: booking._id }).lean();
  return isTenant && agreement?.status === 'draft' ? null : agreement;
};

// GET /api/agreements/:bookingId (its two people)
export const getAgreement = async (req, res) => {
  const parties = await loadParties(req.params.bookingId, req.user._id);
  const { booking, isTenant } = parties;
  const agreement = await findFor(parties);
  const canEdit = !isTenant && booking.status === 'approved' && agreement?.status !== 'agreed';
  res.json({
    data: {
      booking,
      isTenant,
      canEdit,
      agreement,
      ...(canEdit
        ? { facts: await readFacts(parties), defaults: agreement || (await readDefaults(parties)) }
        : {}),
    },
  });
};

// PUT /api/agreements/:bookingId (owner): saves a draft, or with `send` confirms it and sends it
export const saveAgreement = async (req, res) => {
  const parties = await loadParties(req.params.bookingId, req.user._id);
  const { booking, isTenant, tenant } = parties;
  if (isTenant) throw forbidden('Only the owner can do this');
  if (booking.status !== 'approved') {
    throw conflict('An agreement is written for an approved booking');
  }
  const send = req.body.send === true;
  const changes = {
    ...(await readFacts(parties)),
    ...Object.fromEntries(CHOICES.map((name) => [name, req.body[name]])),
    status: send ? 'sent' : 'draft',
    ownerConfirmedAt: send ? new Date() : null,
    tenantConfirmedAt: null,
  };
  // Never over a text both have agreed on: the filter then finds nothing, and creating a second one
  // for the same booking is refused by the database
  let agreement;
  try {
    agreement = await Agreement.findOneAndUpdate(
      { booking: booking._id, status: { $ne: 'agreed' } },
      { $set: changes, $inc: { version: 1 } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    ).lean();
  } catch (err) {
    if (err.code === 11000)
      throw conflict('You have both agreed, so the text can no longer change');
    throw err;
  }
  if (send) {
    await notify({
      user: tenant,
      type: 'agreement_sent',
      params: { name: req.user.name, home: booking.property.title },
      link: linkTo(booking._id),
      meta: { bookingId: booking._id },
    });
  }
  res.json({ message: send ? 'Agreement sent' : 'Draft saved', data: { agreement } });
};

// PUT /api/agreements/:bookingId/confirm (tenant): to the version they have read
export const confirmAgreement = async (req, res) => {
  const { booking, isTenant, owner } = await loadParties(req.params.bookingId, req.user._id);
  if (!isTenant) throw forbidden('Only the tenant can do this');
  if (booking.status !== 'approved') {
    throw conflict('An agreement is written for an approved booking');
  }
  const sent = await Agreement.findOne({ booking: booking._id, status: 'sent' })
    .select('version')
    .lean();
  // The query names the version again, for a change that arrives in between
  const agreement =
    sent?.version === req.body.version &&
    (await Agreement.findOneAndUpdate(
      { _id: sent._id, status: 'sent', version: sent.version },
      { $set: { status: 'agreed', tenantConfirmedAt: new Date() } }
    ));
  if (!agreement) {
    throw conflict('The text has changed since you opened it. Please read it again.');
  }
  await notify({
    user: owner,
    type: 'agreement_agreed',
    params: { name: req.user.name, home: booking.property.title },
    link: linkTo(booking._id),
    meta: { bookingId: booking._id },
  });
  res.json({ message: 'You have both agreed' });
};

// GET /api/agreements/:bookingId/pdf (its two people)
export const getAgreementPdf = async (req, res) => {
  const parties = await loadParties(req.params.bookingId, req.user._id);
  const agreement = await findFor(parties);
  if (!agreement) throw notFound('Agreement');
  const language = toLanguage(req.query.language || req.language);
  const { say, ...pdf } = createPdf({ language, title: 'Rental agreement' });
  const agreed = agreement.status === 'agreed';

  if (!agreed) {
    pdf.paragraph(say('This is a draft. It counts once both sides have confirmed it.'), {
      muted: true,
    });
  }
  pdf.rows([
    [say('Owner'), agreement.ownerName],
    [say('Tenant'), agreement.tenantName],
    [say('Property'), agreement.home],
    [say('To be used for'), agreement.purpose],
    [say('Time'), say('{start} to {end}', { start: agreement.startDate, end: agreement.endDate })],
    [say('Rent for thirty days'), say('৳{amount}', { amount: agreement.monthlyRent })],
    [say('Deposit'), say('৳{amount}', { amount: agreement.deposit })],
    [say('Notice before leaving'), say('{days} days', { days: agreement.noticeDays })],
  ]);
  const clauses = [
    [
      'Rent',
      'The tenant pays the rent at the start of every thirty days. A shorter last period is charged by the day.',
    ],
    [
      'Deposit',
      'The owner holds the deposit and gives it back when the tenant leaves, less unpaid rent and the cost of damage beyond normal use.',
    ],
    [
      'Leaving early',
      'Whoever wants to end the rental early tells the other in writing, with the notice above. Both can agree on another day.',
    ],
    [
      'Care of the property',
      'The tenant uses the property only for what is written above, keeps it clean and in good order, and does not let it to others without the owner’s consent. The owner keeps what belongs to it, such as the building, water and electricity, in working order.',
    ],
  ];
  clauses.forEach(([title, text]) => {
    pdf.heading(say(title));
    pdf.paragraph(say(text));
  });
  if (agreement.bills) {
    pdf.heading(say('Bills'));
    pdf.paragraph(agreement.bills);
  }
  if (agreement.rules) {
    pdf.heading(say('Rules for the property'));
    pdf.paragraph(agreement.rules);
  }

  pdf.heading(say('Confirmed on UrbanNest'));
  pdf.rows([
    [
      agreement.ownerName,
      agreement.ownerConfirmedAt
        ? say('Confirmed on {date}', { date: agreement.ownerConfirmedAt })
        : say('Not confirmed yet'),
    ],
    [
      agreement.tenantName,
      agreement.tenantConfirmedAt
        ? say('Confirmed on {date}', { date: agreement.tenantConfirmedAt })
        : say('Not confirmed yet'),
    ],
  ]);
  pdf.signatures([say('Owner’s signature'), say('Tenant’s signature')]);
  pdf.paragraph(
    say(
      'UrbanNest is not a party to this agreement and gives no legal advice. For a long rental or a lease, have it checked and put it on stamped paper.'
    ),
    { muted: true }
  );
  pdf.send(res, `urbannest-agreement-${String(agreement.booking).slice(-8).toUpperCase()}.pdf`);
};
