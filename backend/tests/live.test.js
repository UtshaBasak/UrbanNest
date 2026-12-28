import http from 'node:http';
import request from 'supertest';
import { io as connect } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startLive, stopLive } from '../utils/live.js';
import {
  PASSWORD,
  app,
  createBooking,
  createProperty,
  createUser,
  makePassword,
  signedIn,
  visitor,
} from './helpers/app.js';

let server;
let address;
let sockets;
beforeEach(async () => {
  server = http.createServer(app);
  startLive(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${server.address().port}`;
  sockets = [];
});
afterEach(async () => {
  sockets.forEach((socket) => socket.close());
  stopLive();
  await new Promise((resolve) => server.close(resolve));
  vi.unstubAllEnvs();
});

const cookieOf = async (user, password = PASSWORD) => {
  const browser = await visitor();
  const { headers } = await browser
    .post('/api/auth/login', { email: user.email, password })
    .expect(200);
  return headers['set-cookie'].find((cookie) => cookie.startsWith('token=')).split(';')[0];
};
const open = (headers) => {
  const socket = connect(address, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: headers,
  });
  sockets.push(socket);
  const news = [];
  socket.on('new', (what) => news.push(what));
  return new Promise((resolve) => {
    socket.on('connect', () => resolve({ socket, news, isOpen: true }));
    socket.on('connect_error', () => resolve({ socket, news, isOpen: false }));
  });
};

describe('live updates', () => {
  it('are for people who are signed in, on the site itself', async () => {
    const user = await createUser();
    const cookie = await cookieOf(user);
    expect((await open({ Cookie: cookie })).isOpen).toBe(true);
    expect((await open({})).isOpen).toBe(false);
    expect((await open({ Cookie: 'token=made-up' })).isOpen).toBe(false);

    vi.stubEnv('NODE_ENV', 'production');
    expect((await open({ Cookie: cookie, Origin: 'https://bad.example' })).isOpen).toBe(false);
    expect((await open({ Cookie: cookie })).isOpen).toBe(false);
    expect((await open({ Cookie: cookie, Origin: address })).isOpen).toBe(true);
  });

  it('say that a message came and was read, to the two people only and without its text', async () => {
    const owner = await signedIn('owner');
    const tenant = await signedIn('tenant');
    const booking = await createBooking(tenant.user, await createProperty(owner.user));
    const stranger = await open({ Cookie: await cookieOf(await createUser()) });
    const [theirs, mine] = [
      await open({ Cookie: await cookieOf(owner.user) }),
      await open({ Cookie: await cookieOf(tenant.user) }),
    ];
    const talk = `/api/messages/${booking._id}`;
    await tenant.post(talk, { text: 'When can I come?' }).expect(201);
    await vi.waitFor(() => expect([...theirs.news].sort()).toEqual(['messages', 'notifications']));
    expect((await tenant.get(talk)).body.data.seen).toBe(false);
    mine.news.length = 0;
    await owner.get(talk).expect(200);
    await vi.waitFor(() => expect(mine.news).toEqual(['messages']));
    expect((await tenant.get(talk)).body.data.seen).toBe(true);
    expect(stranger.news).toEqual([]);
  });

  it('end with a new password, for good for the others', async () => {
    const member = await signedIn('tenant');
    const cookie = await cookieOf(member.user);
    const { socket } = await open({ Cookie: cookie });
    const closed = new Promise((resolve) => socket.on('disconnect', resolve));
    await new Promise((resolve) => setTimeout(resolve, 2100));
    await member
      .put('/api/auth/password', { currentPassword: PASSWORD, newPassword: makePassword() })
      .expect(200);
    expect(await closed).toBe('io server disconnect');
    expect((await open({ Cookie: cookie })).isOpen).toBe(false);
  });

  it('are at most ten for one person', async () => {
    const cookie = await cookieOf(await createUser());
    for (let i = 0; i < 10; i += 1) expect((await open({ Cookie: cookie })).isOpen).toBe(true);
    expect((await open({ Cookie: cookie })).isOpen).toBe(false);
    // The site itself goes on as before
    expect((await request(server).get('/health')).status).toBe(200);
  });
});
