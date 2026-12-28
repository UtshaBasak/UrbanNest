// What listings and reviews are checked for. A rule only asks an administrator to look: it proves
// nothing, and nothing is hidden because of it.

/** What the site calls each finding. The site has a sentence for every one. */
export const FINDINGS = [
  'abuse',
  'burst',
  'contact',
  'copied',
  'link',
  'payment',
  'price',
  'promotion',
  // Labels of the model, where there is one
  'model_spam',
  'model_abuse',
  'model_scam',
  'model_unrelated',
];

const latinDigits = (text) =>
  text.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
export const tidy = (text) => latinDigits(String(text || '').normalize('NFC')).toLowerCase();

// A mobile number of Bangladesh, in Latin or Bangla digits. Two rents side by side are none.
const PHONE = /(?:[+＋]?(?:88|৮৮)[\s-]?)?[0০][1১][3-9৩-৯](?:[\s-]?[\d০-৯]){8}/g;
// Any other number written with its country
const FOREIGN_PHONE = /\+\d(?:[\s-]?\d){8,14}/g;
const LINK =
  /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]{2,}\.(?:com|net|org|info|xyz|shop|site|online|top)\b/;

/** The same text without phone numbers and addresses, for the model. */
export const withoutContacts = (text) =>
  String(text || '')
    .split(/(\s+)/)
    .map((word) => (word.includes('@') ? '[address]' : word))
    .join('')
    .replace(PHONE, '[number]')
    .replace(FOREIGN_PHONE, '[number]');

const PROMOTION = [
  'earn money',
  'online income',
  'promo code',
  'click here',
  'subscribe',
  'loan offer',
  'ঘরে বসে আয়',
  'অনলাইন ইনকাম',
  'লোন দেওয়া হয়',
];
// Asking for money before anyone has seen the place is how rental fraud works
const PAYMENT = [
  'advance before visit',
  'pay before visit',
  'pay first',
  'send money first',
  'send the advance first',
  'bkash first',
  'advance bkash',
  'booking money before',
  'আগে টাকা পাঠান',
  'আগে বিকাশ',
  'বিকাশ করে বুকিং',
  'দেখার আগে টাকা',
  'দেখার আগে অগ্রিম',
];
// Strong words only: a complaint about a bad flat is not abuse
const ABUSE = [
  'fuck',
  'fucking',
  'motherfucker',
  'bitch',
  'bastard',
  'whore',
  'kill you',
  'harami',
  'haramjada',
  'kuttar baccha',
  'shuorer baccha',
  'magi',
  'khanki',
  'হারামি',
  'হারামজাদা',
  'কুত্তার বাচ্চা',
  'শুয়োরের বাচ্চা',
  'মাগি',
  'খানকি',
  'মেরে ফেলব',
];

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// As whole words, also in Bangla, where \b does not work
const anyOf = (phrases) =>
  new RegExp(
    `(?<![\\p{L}\\p{M}])(?:${phrases.map((p) => escape(tidy(p))).join('|')})(?![\\p{L}\\p{M}])`,
    'u'
  );
const IS_PROMOTION = anyOf(PROMOTION);
const IS_PAYMENT = anyOf(PAYMENT);
const IS_ABUSE = anyOf(ABUSE);

const inWords = (text) => {
  const found = [];
  if (IS_ABUSE.test(text)) found.push('abuse');
  if (IS_PROMOTION.test(text)) found.push('promotion');
  // The end of an email address is no link
  const words = text.split(/\s/).filter((word) => !word.includes('@'));
  if (words.some((word) => LINK.test(word))) found.push('link');
  return found;
};

const LONG_ENOUGH = 60;
const wordsOf = (text) => new Set(tidy(text).match(/[\p{L}\p{M}\d]+/gu) || []);
/** Whether two texts are the same but for a few words. */
export const isCopy = (one, other) => {
  if (tidy(one).length < LONG_ENOUGH || tidy(other).length < LONG_ENOUGH) return false;
  const [a, b] = [wordsOf(one), wordsOf(other)];
  const shared = [...a].filter((word) => b.has(word)).length;
  return shared / (a.size + b.size - shared) >= 0.8;
};

const median = (numbers) => numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 2)];
const ENOUGH_TO_COMPARE = 5;

/** `others` are the live listings of other owners, `rents` those of the same type. */
export const checkListingText = ({ title, description, price }, { others, rents }) => {
  const text = tidy(`${title}\n${description}`);
  const found = inWords(text);
  if (IS_PAYMENT.test(text)) found.push('payment');
  if (others.some((other) => isCopy(other, description))) found.push('copied');
  if (rents.length >= ENOUGH_TO_COMPARE && price > 0) {
    const usual = median(rents);
    if (price < usual / 6 || price > usual * 12) found.push('price');
  }
  return found;
};

const BURST = 4;
/** `others` are reviews by other people, `lately` how many this listing got in the last hour. */
export const checkReviewText = ({ comment }, { others, lately }) => {
  const text = tidy(comment);
  const found = inWords(text);
  if (withoutContacts(text) !== text) found.push('contact');
  if (others.some((other) => isCopy(other, comment))) found.push('copied');
  if (lately >= BURST) found.push('burst');
  return found;
};
