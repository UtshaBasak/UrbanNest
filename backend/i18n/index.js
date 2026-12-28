import bn from './bn.js';

// What the API writes to people: errors, notifications and emails. The English text is the key, as
// it is on the site. Log lines and the stored data stay English.
export const LANGUAGES = ['en', 'bn'];
const DICTIONARIES = { bn };
const DHAKA = { timeZone: 'Asia/Dhaka' };
const formats = Object.fromEntries(
  [
    ['en', 'en-GB', 'en-IN'],
    ['bn', 'bn-BD', 'bn-BD'],
  ].map(([language, dates, numbers]) => [
    language,
    {
      date: new Intl.DateTimeFormat(dates, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...DHAKA,
      }),
      number: new Intl.NumberFormat(numbers),
    },
  ])
);

export const toLanguage = (value) => (LANGUAGES.includes(value) ? value : 'en');

export const formatDate = (value, language = 'en') =>
  formats[language].date.format(new Date(value));
export const formatNumber = (value, language = 'en') => formats[language].number.format(value);

const show = (value, language) => {
  if (value instanceof Date) return formatDate(value, language);
  if (typeof value === 'number') return formatNumber(value, language);
  // A word of ours inside a sentence, such as the name of a thing that was not found
  if (value?.text) return translate(language, value.text);
  return String(value ?? '');
};

/** The text in a language, with each {name} filled in. Dates and numbers are written its way. */
export const translate = (language, text, params = {}) =>
  (DICTIONARIES[language]?.[text] ?? text).replace(/\{(\w+)\}/g, (whole, name) =>
    name in params ? show(params[name], language) : whole
  );
