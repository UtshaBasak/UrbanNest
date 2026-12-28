import User from '../models/User.js';

/** Whether either of two people has blocked the other. */
export const isBlockedBetween = async (a, b) =>
  Boolean(
    await User.exists({
      $or: [
        { _id: a, blocked: b },
        { _id: b, blocked: a },
      ],
    })
  );
