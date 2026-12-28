import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '../api/client';

const HIDDEN_MS = 60_000;
const AGAIN_MS = 2_000;

let connected = false;
const listeners = new Set();
const setConnected = (next) => {
  connected = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Whether the server tells this page about news by itself. If not, the page has to ask. */
export const useIsLive = () => useSyncExternalStore(subscribe, () => connected);

/**
 * Keeps a connection open while someone is signed in and looking at the page. A page in the
 * background lets go of it after a minute: each open connection keeps a free server awake.
 */
export const useLive = (userId) => {
  const client = useQueryClient();
  useEffect(() => {
    if (!userId) return undefined;
    let socket;
    let timer;
    let over = false;
    const refresh = (what) => {
      client.invalidateQueries({ queryKey: ['notifications'] });
      if (what === 'messages') client.invalidateQueries({ queryKey: ['messages'] });
    };
    const onVisibility = () => {
      clearTimeout(timer);
      if (document.hidden) timer = setTimeout(() => socket?.disconnect(), HIDDEN_MS);
      else socket?.connect();
    };
    import('socket.io-client')
      .then(({ io }) => {
        if (over) return;
        const address = new URL(API_BASE_URL, window.location.origin).origin;
        socket = io(address, {
          transports: ['websocket'],
          withCredentials: true,
          reconnectionDelay: AGAIN_MS,
          reconnectionDelayMax: 60_000,
        });
        socket.on('connect', () => setConnected(true));
        socket.on('disconnect', (reason) => {
          setConnected(false);
          // The server closed it, such as after a new password. Whoever is still signed in may return.
          if (reason === 'io server disconnect')
            timer = setTimeout(() => socket.connect(), AGAIN_MS);
        });
        socket.on('new', refresh);
      })
      // The page asks every now and then instead
      .catch(() => {});
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      over = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      socket?.disconnect();
      setConnected(false);
    };
  }, [userId, client]);
};
