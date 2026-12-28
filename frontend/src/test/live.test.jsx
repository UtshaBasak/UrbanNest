import { act, screen, waitFor } from '@testing-library/react';
import { io } from 'socket.io-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openApp, tenant } from './render';

// The connection, played by this
const fakeSocket = () => {
  const on = {};
  const socket = {
    on: vi.fn((name, listener) => {
      on[name] = listener;
    }),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  io.mockReturnValue(socket);
  return { socket, tell: (name, value) => act(() => on[name](value)) };
};
const setHidden = (hidden) => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
  document.dispatchEvent(new Event('visibilitychange'));
};
afterEach(() => {
  vi.useRealTimers();
  delete document.hidden;
});

const talk = (seen, texts) => ({
  booking: { _id: 'b1', status: 'approved', property: { _id: 'p1', title: 'Flat' } },
  other: { _id: 'o1', name: 'Omar Owner' },
  messages: texts.map((text, index) => ({
    _id: `m${index}`,
    sender: 't1',
    text,
    createdAt: '2026-12-01T10:00:00.000Z',
  })),
  hasMore: false,
  seen,
  canWrite: true,
});

describe('live updates', () => {
  it('are for people who are signed in', async () => {
    io.mockClear();
    openApp('/about');
    await screen.findByRole('heading', { level: 1 });
    expect(io).not.toHaveBeenCalled();
  });

  it('fetch the conversation again when there is news in it', async () => {
    const { tell } = fakeSocket();
    let state = talk(false, ['When can I come?']);
    openApp('/messages/b1', { user: tenant, replies: { 'GET /messages/b1': () => state } });
    expect(await screen.findByText('When can I come?')).toBeInTheDocument();
    expect(screen.queryByText('Seen')).not.toBeInTheDocument();
    await waitFor(() => expect(io).toHaveBeenCalled());
    state = talk(true, ['When can I come?']);
    tell('connect');
    tell('new', 'messages');
    expect(await screen.findByText('Seen')).toBeInTheDocument();
  });

  it('let go of the connection in the background, and take it up again', async () => {
    const { socket, tell } = fakeSocket();
    openApp('/about', { user: tenant });
    await waitFor(() => expect(socket.on).toHaveBeenCalled());
    vi.useFakeTimers();
    setHidden(true);
    vi.advanceTimersByTime(59_000);
    expect(socket.disconnect).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2_000);
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    setHidden(false);
    expect(socket.connect).toHaveBeenCalledTimes(1);
    tell('disconnect', 'io server disconnect');
    vi.advanceTimersByTime(2_100);
    expect(socket.connect).toHaveBeenCalledTimes(2);
  });
});
