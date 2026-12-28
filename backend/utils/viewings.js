import User from '../models/User.js';
import Viewing from '../models/Viewing.js';
import { notify } from './notify.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
export const VIEWINGS_LINK = '/viewings';

const upcoming = (now = new Date()) => ({ status: 'booked', startsAt: { $gt: now } });

/** Everything about a listing's future viewings ends: the listing is going away. */
export const closeViewings = async (properties) => {
  const filter = { property: { $in: properties } };
  const booked = await Viewing.find({ ...filter, ...upcoming() })
    .populate('property', 'title')
    .lean();
  await Viewing.deleteMany({ ...filter, status: 'open' });
  await Viewing.updateMany({ ...filter, ...upcoming() }, { $set: { status: 'cancelled' } });
  await Promise.all(
    booked.map(({ tenant, property, startsAt }) =>
      notify({
        user: tenant,
        type: 'viewing_cancelled_by_owner',
        params: { home: property.title, time: { moment: startsAt } },
        link: VIEWINGS_LINK,
      })
    )
  );
};

/** Before a tenant's account goes: their times open up again, and the owners are told. */
export const releaseViewings = async (tenant) => {
  const booked = await Viewing.find({ tenant, ...upcoming() })
    .populate('property', 'title')
    .lean();
  if (!booked.length) return;
  const { name } = await User.findById(tenant).select('name').lean();
  await Viewing.updateMany({ tenant, ...upcoming() }, { $set: OPEN_AGAIN });
  await Promise.all(
    booked.map(({ owner, property, startsAt }) =>
      notify({
        user: owner,
        type: 'viewing_cancelled_by_tenant',
        params: { name, home: property.title, time: { moment: startsAt } },
        link: VIEWINGS_LINK,
      })
    )
  );
};

export const OPEN_AGAIN = {
  status: 'open',
  tenant: null,
  note: '',
  bookedAt: null,
  remindedAt: null,
};

// A day ahead, or two hours ahead for a time that was taken later than that. Someone who has only
// just chosen a time needs no reminder.
const isDue = ({ startsAt, bookedAt }, now) =>
  [DAY_MS, 2 * HOUR_MS].some((ahead) => {
    const moment = startsAt.getTime() - ahead;
    return bookedAt.getTime() <= moment && now.getTime() >= moment;
  });

/**
 * Remind both sides. Several servers can run this on the same database: each viewing is claimed in
 * one step, and only the server that claimed it sends. A viewing that has begun is left alone, so a
 * server that slept does not send stale reminders.
 */
export const sendViewingReminders = async (now = new Date()) => {
  const soon = await Viewing.find({
    status: 'booked',
    remindedAt: null,
    startsAt: { $gt: now, $lte: new Date(now.getTime() + DAY_MS) },
  }).lean();
  let sent = 0;
  for (const viewing of soon.filter((item) => isDue(item, now))) {
    const claimed = await Viewing.findOneAndUpdate(
      { _id: viewing._id, status: 'booked', remindedAt: null },
      { $set: { remindedAt: now } }
    ).populate('property', 'title location');
    if (!claimed?.property) continue;
    const { title: home, location } = claimed.property;
    const params = { home, location, time: { moment: claimed.startsAt } };
    for (const user of [claimed.tenant, claimed.owner]) {
      await notify({ user, type: 'viewing_reminder', params, link: VIEWINGS_LINK });
    }
    sent += 1;
  }
  // Times nobody took
  await Viewing.deleteMany({ status: 'open', startsAt: { $lt: now } });
  return sent;
};
