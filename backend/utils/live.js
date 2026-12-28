import { Server } from 'socket.io';
import { allowedOrigins, isProduction } from '../config/env.js';
import logger from '../config/logger.js';
import { readToken, userFromToken } from '../middleware/auth.js';

// Tells open pages that something is new, over a WebSocket. A message only names what changed, and
// the page fetches it the usual way, with all the usual checks. Nothing is accepted from browsers.

const MOST_FOR_ONE = 10;
let io = null;

const roomOf = (user) => `user:${user}`;
const tokenIn = ({ headers }) => /(?:^|;\s*)token=([^;]+)/.exec(headers.cookie || '')?.[1];

// Express's checks do not cover this, so the origin and the sign-in are checked here
const isAllowed = (request) => {
  const { origin, host } = request.headers;
  const isOwn = () => {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  };
  if (isProduction() && !isOwn() && !allowedOrigins().includes(origin)) return false;
  return Boolean(readToken(tokenIn(request)));
};

export const startLive = (server) => {
  io = new Server(server, {
    serveClient: false,
    // Without it a page asks every now and then, as it does when this is not there at all
    transports: ['websocket'],
    maxHttpBufferSize: 1_000,
    allowRequest: (request, answer) => answer(null, isAllowed(request)),
  });
  io.use(async (socket, next) => {
    try {
      const user = await userFromToken(tokenIn(socket.request));
      if (!user) return next(new Error('Please sign in to continue'));
      const room = roomOf(user._id);
      if ((io.sockets.adapter.rooms.get(room)?.size || 0) >= MOST_FOR_ONE) {
        return next(new Error('Too many open pages'));
      }
      socket.join(room);
      return next();
    } catch (err) {
      logger.error({ err }, 'Could not open a live connection');
      return next(new Error('Something went wrong'));
    }
  });
  return io;
};

/** Tell the open pages of one person what to fetch again: 'notifications' or 'messages'. */
export const tell = (user, what) => io?.to(roomOf(user)).emit('new', what);

/** Close someone's connections. Pages that are still signed in connect again by themselves. */
export const closeLive = (user) => io?.in(roomOf(user)).disconnectSockets(true);

export const stopLive = () => {
  io?.disconnectSockets(true);
  io = null;
};
