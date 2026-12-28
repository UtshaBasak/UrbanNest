import crypto from 'node:crypto';
import Invite from '../models/Invite.js';
import User from '../models/User.js';
import { translate } from '../i18n/index.js';
import { sendEmail } from './email.js';
import { HttpError } from './httpError.js';
import { notify } from './notify.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const INVITES_A_DAY = 10;
// All members together: the site sends from one Gmail account, which has a limit of its own
const SITE_INVITES_A_DAY = 100;

const keyOf = (address) =>
  crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(`invite|${String(address).toLowerCase()}`)
    .digest('hex');

// The name goes to a stranger in an email from this site, so it can hold no address of a website
const plainName = (name) =>
  name
    .replace(/[^\p{L}\p{M}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);

const lately = () => ({ createdAt: { $gt: new Date(Date.now() - DAY_MS) } });
export const countInvitesToday = (from) => Invite.countDocuments({ from, ...lately() });

/** Invite an address, once in its life. Nobody learns whether it has an account or an invitation. */
export const inviteFriend = async (sender, address) => {
  if ((await countInvitesToday(sender._id)) >= INVITES_A_DAY) {
    throw new HttpError(429, 'That is enough for today. You can invite more people tomorrow.');
  }
  if ((await Invite.countDocuments(lately())) >= SITE_INVITES_A_DAY) {
    throw new HttpError(429, 'Many people are inviting friends today. Please try again tomorrow.');
  }
  const invite = { from: sender._id, address: keyOf(address) };
  // Counted all the same: a number that stays as it was would give away that the address is known
  const pretend = () => Invite.create({ from: sender._id, address: crypto.randomUUID() });
  if (await User.exists({ email: String(address) })) {
    await pretend();
    return;
  }
  const { upsertedCount } = await Invite.updateOne(
    { address: invite.address },
    { $setOnInsert: { ...invite, createdAt: new Date() } },
    { upsert: true }
  );
  if (!upsertedCount) {
    await pretend();
    return;
  }
  const { language } = sender;
  const say = (text, params) => translate(language, text, params);
  const name = plainName(sender.name) || say('A friend');
  void sendEmail({
    to: address,
    language,
    title: say('{name} invites you to UrbanNest', { name }),
    paragraphs: [
      say(
        'UrbanNest is a website for renting homes, shops, commercial space and land in Bangladesh straight from their owners. Joining is free.'
      ),
    ],
    button: 'Have a look',
    path: '/register',
    footer: 'We write to you once only, and did not keep your address.',
  });
};

/** Greet someone whose address is confirmed now, and tell whoever invited them. */
export const welcome = async ({ _id, email, name, role }) => {
  if (role !== 'admin') {
    await notify({
      user: _id,
      type: role === 'owner' ? 'welcome_owner' : 'welcome_tenant',
      params: { name },
      link: role === 'owner' ? '/properties/new' : '/how-it-works',
    });
  }
  const invite = await Invite.findOneAndUpdate(
    { address: keyOf(email), joinedAt: null },
    { $set: { joinedAt: new Date() } }
  ).lean();
  if (invite) {
    await notify({
      user: invite.from,
      type: 'friend_joined',
      params: { name },
      link: `/users/${_id}`,
    });
  }
};
