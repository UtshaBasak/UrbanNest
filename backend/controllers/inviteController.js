import { isMailOn } from '../config/mailer.js';
import Invite from '../models/Invite.js';
import { badRequest } from '../utils/httpError.js';
import { INVITES_A_DAY, countInvitesToday, inviteFriend } from '../utils/invites.js';

// GET /api/invites
export const getInvites = async (req, res) => {
  const from = req.user._id;
  const [sent, joined, today] = await Promise.all([
    Invite.countDocuments({ from }),
    Invite.countDocuments({ from, joinedAt: { $ne: null } }),
    countInvitesToday(from),
  ]);
  res.json({ data: { sent, joined, left: Math.max(0, INVITES_A_DAY - today) } });
};

// POST /api/invites
export const sendInvite = async (req, res) => {
  if (!isMailOn() || !req.user.emailConfirmedAt) {
    throw badRequest('Confirm your email address first');
  }
  await inviteFriend(req.user, String(req.body.email));
  res.status(202).json({ message: 'If they are not here yet, an invitation is on its way' });
};
