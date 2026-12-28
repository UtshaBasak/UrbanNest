import Property from '../models/Property.js';
import User from '../models/User.js';
import VerificationRequest from '../models/VerificationRequest.js';
import { conflict, notFound } from '../utils/httpError.js';
import { ACCOUNT_SELECT, presentUser } from '../utils/images.js';
import { audit } from '../utils/audit.js';
import { notify } from '../utils/notify.js';
import { buildPagination, parsePagination, pickFilter } from '../utils/request.js';

const STATUSES = VerificationRequest.schema.path('status').enumValues;

// GET /api/verification/my (owner): the latest request, if there is one
export const getMyVerification = async (req, res) => {
  const request = await VerificationRequest.findOne({ owner: req.user._id })
    .select('note status decisionNote createdAt')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ data: { verified: Boolean(req.user.verifiedAt), request } });
};

// POST /api/verification (owner)
export const requestVerification = async (req, res) => {
  if (req.user.verifiedAt) throw conflict('You are already verified');
  if (await VerificationRequest.exists({ owner: req.user._id, status: 'pending' })) {
    throw conflict('Your request is already waiting');
  }
  const { _id } = await VerificationRequest.create({ owner: req.user._id, note: req.body.note });
  const admins = await User.distinct('_id', { role: 'admin', isActive: true });
  await Promise.all(
    admins.map((user) =>
      notify({
        user,
        type: 'verification_requested',
        params: { name: req.user.name },
        link: '/dashboard?tab=verifications',
        meta: { verificationId: _id },
      })
    )
  );
  res.status(201).json({ message: 'Request sent' });
};

// GET /api/admin/verifications: those waiting come first, the longest wait on top
export const listVerifications = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const status = pickFilter(req.query.status, STATUSES, 'status') || 'pending';
  const [requests, total] = await Promise.all([
    VerificationRequest.find({ status })
      .populate('owner', ACCOUNT_SELECT)
      .sort({ createdAt: status === 'pending' ? 1 : -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    VerificationRequest.countDocuments({ status }),
  ]);
  const verifications = await Promise.all(
    requests.map(async (request) => ({
      ...request,
      owner: presentUser(request.owner),
      listings: await Property.find({ owner: request.owner?._id, isActive: true })
        .select('title location')
        .limit(5)
        .lean(),
    }))
  );
  res.json({ data: { verifications, pagination: buildPagination(total, page, limit) } });
};

// PUT /api/admin/verifications/:id
export const decideVerification = async (req, res) => {
  const { decision, note = '' } = req.body;
  const approved = decision === 'approve';
  const request = await VerificationRequest.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    {
      $set: {
        status: approved ? 'approved' : 'rejected',
        decisionNote: note,
        decidedBy: req.user._id,
      },
    }
  );
  if (!request) throw conflict('This request has already been decided');
  if (approved) {
    await User.updateOne(
      { _id: request.owner, role: 'owner' },
      { $set: { verifiedAt: new Date() } }
    );
  }
  const declined = note ? 'verification_declined_note' : 'verification_declined';
  await notify({
    user: request.owner,
    type: approved ? 'verification_approved' : declined,
    params: { note },
    link: '/profile-settings',
  });
  const owner = await User.findById(request.owner).select('name').lean();
  await audit(req, approved ? 'badge_given' : 'check_declined', {
    target: request.owner,
    label: owner?.name,
    details: note,
  });
  res.json({ message: approved ? 'Owner verified' : 'Request declined' });
};

// DELETE /api/admin/users/:id/verification: takes the badge away again
export const removeVerification = async (req, res) => {
  const user = await User.findOneAndUpdate(
    { _id: req.params.id },
    { $set: { verifiedAt: null } },
    { projection: 'name' }
  ).lean();
  if (!user) throw notFound('User');
  await audit(req, 'badge_removed', { target: user._id, label: user.name });
  res.json({ message: 'Badge removed' });
};

// PUT /api/admin/users/:id/verification: gives it without a request, to an owner who was checked
export const giveVerification = async (req, res) => {
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'owner' },
    { $set: { verifiedAt: new Date() } },
    { projection: 'name' }
  ).lean();
  if (!user) throw notFound('Owner');
  await VerificationRequest.updateMany(
    { owner: user._id, status: 'pending' },
    { $set: { status: 'approved', decidedBy: req.user._id } }
  );
  await notify({ user: user._id, type: 'verification_approved', link: '/profile-settings' });
  await audit(req, 'badge_given', { target: user._id, label: user.name });
  res.json({ message: 'Owner verified' });
};
