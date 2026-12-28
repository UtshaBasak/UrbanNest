import { useSyncExternalStore } from 'react';

// theme-init.js has set <html data-theme> before the page is drawn; this reads and switches it
const listeners = new Set();
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = () => document.documentElement.dataset.theme || 'light';

const toggleTheme = () => {
  const next = read() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('theme', next);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed
  }
  listeners.forEach((listener) => listener());
};

export const useTheme = () => ({ theme: useSyncExternalStore(subscribe, read), toggleTheme });
