import { useSyncExternalStore } from 'react';

// Short lists of listing ids kept in this browser: homes to compare and homes seen recently

const listeners = new Set();
const cache = new Map();
const EMPTY = [];

const read = (key) => {
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return EMPTY;
  }
  if (cache.get(key)?.raw !== raw) {
    let ids = EMPTY;
    try {
      const parsed = JSON.parse(raw || '[]');
      if (Array.isArray(parsed)) ids = parsed.filter((id) => typeof id === 'string');
    } catch {
      // Not something this site wrote; start again
    }
    cache.set(key, { raw, ids });
  }
  return cache.get(key).ids;
};

const write = (key, ids) => {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Storage is blocked or full; the list is a convenience, so carry on without it
  }
  listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
  listeners.add(listener);
  window.addEventListener('storage', listener); // changes made in another tab
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
};

const useIds = (key) => useSyncExternalStore(subscribe, () => read(key));

const COMPARE_KEY = 'compareProperties';
export const MAX_COMPARED = 2;
export const useCompare = () => {
  const ids = useIds(COMPARE_KEY).slice(-MAX_COMPARED);
  return {
    ids,
    // A third home takes the place of the oldest one
    add: (id) =>
      write(COMPARE_KEY, [...ids.filter((item) => item !== id), id].slice(-MAX_COMPARED)),
    remove: (id) =>
      write(
        COMPARE_KEY,
        ids.filter((item) => item !== id)
      ),
  };
};

const RECENT_KEY = 'recentlyViewedProperties';
const MAX_RECENT = 8;
export const useRecentlyViewed = () => useIds(RECENT_KEY);
export const rememberViewed = (id) =>
  write(RECENT_KEY, [id, ...read(RECENT_KEY).filter((item) => item !== id)].slice(0, MAX_RECENT));

const SEARCHES_KEY = 'recentSearches';
const MAX_SEARCHES = 5;
export const useRecentSearches = () => useIds(SEARCHES_KEY);
export const rememberSearch = (text) =>
  write(
    SEARCHES_KEY,
    [text, ...read(SEARCHES_KEY).filter((item) => item !== text)].slice(0, MAX_SEARCHES)
  );
export const forgetSearches = () => write(SEARCHES_KEY, []);
