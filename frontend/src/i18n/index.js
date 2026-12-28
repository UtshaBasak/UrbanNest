import { Fragment, createElement } from 'react';

// The site in English and Bangla. The English text is the key: t('Sign in') looks it up in bn.js
// and falls back to itself. The language is settled before the app is loaded, and switching it
// reloads the page, so t() may be used anywhere, also outside components.
//
// Stored values (types, statuses, amenities) stay English everywhere except on the screen.

export const LANGUAGES = [
  { id: 'en', name: 'English' },
  { id: 'bn', name: 'বাংলা' },
];
const STORAGE_KEY = 'language';
const LOCALES = { en: 'en-GB', bn: 'bn-BD' };

let language = 'en';
let dictionary = {};

const remembered = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage is blocked
  }
};

const choose = () => {
  const wanted = remembered() || navigator.language?.slice(0, 2);
  return LANGUAGES.some(({ id }) => id === wanted) ? wanted : 'en';
};

/** Call once, before anything that uses t() is imported. */
export const loadLanguage = async (wanted = choose()) => {
  dictionary = wanted === 'bn' ? (await import('./bn')).default : {};
  language = wanted;
  document.documentElement.lang = wanted;
};

export const getLanguage = () => language;
export const getLocale = () => LOCALES[language];

export const setLanguage = (next) => {
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Nothing remembers the choice, so the page stays as it is
  }
  window.location.reload();
};

// Digits are grouped the way Bangladesh writes them: 1,20,000
export const localNumber = (value, options) =>
  new Intl.NumberFormat(language === 'bn' ? 'bn-BD' : 'en-IN', options).format(value);

const show = (value) => (typeof value === 'number' ? localNumber(value) : String(value ?? ''));

/** The text in the chosen language, with each {name} filled in. */
export const t = (text, params) => {
  const found = dictionary[text] ?? text;
  if (!params) return found;
  return found.replace(/\{(\w+)\}/g, (whole, name) =>
    name in params ? show(params[name]) : whole
  );
};

/** Like t(), for a sentence with links in it: rich('See <a>the terms</a>', { a: (text) => … }). */
export const rich = (text, parts) =>
  t(text)
    .split(/(<\w+>.*?<\/\w+>)/)
    .map((piece, index) => {
      const [, name, inner] = /^<(\w+)>(.*)<\/\w+>$/.exec(piece) || [];
      return createElement(Fragment, { key: index }, name ? parts[name](inner) : piece);
    });
