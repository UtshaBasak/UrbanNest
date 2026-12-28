// Places as people type them, in English and Bangla. A search for any spelling finds the others.
const AREAS = [
  ['Dhaka', 'Dacca', 'ঢাকা'],
  ['Dhanmondi', 'Dhanmandi', 'ধানমন্ডি', 'ধানমণ্ডি'],
  ['Mohammadpur', 'Mohammedpur', 'Muhammadpur', 'মোহাম্মদপুর', 'মুহাম্মদপুর'],
  ['Mirpur', 'মিরপুর'],
  ['Uttara', 'উত্তরা'],
  ['Gulshan', 'গুলশান'],
  ['Banani', 'বনানী'],
  ['Baridhara', 'বারিধারা'],
  ['Bashundhara', 'Basundhara', 'বসুন্ধরা'],
  ['Badda', 'বাড্ডা'],
  ['Rampura', 'রামপুরা'],
  ['Banasree', 'Banasri', 'Bonosree', 'বনশ্রী'],
  ['Khilgaon', 'খিলগাঁও', 'খিলগাও'],
  ['Khilkhet', 'খিলক্ষেত'],
  ['Malibagh', 'Malibag', 'মালিবাগ'],
  ['Moghbazar', 'Mogbazar', 'Magbazar', 'মগবাজার'],
  ['Motijheel', 'মতিঝিল'],
  ['Jatrabari', 'যাত্রাবাড়ী', 'যাত্রাবাড়ি'],
  ['Lalmatia', 'লালমাটিয়া'],
  ['Shyamoli', 'Shamoli', 'শ্যামলী'],
  ['Adabor', 'আদাবর'],
  ['Farmgate', 'ফার্মগেট'],
  ['Tejgaon', 'তেজগাঁও', 'তেজগাও'],
  ['Azimpur', 'আজিমপুর'],
  ['Lalbagh', 'Lalbag', 'লালবাগ'],
  ['Wari', 'ওয়ারী'],
  ['Puran Dhaka', 'Old Dhaka', 'পুরান ঢাকা'],
  ['Savar', 'সাভার'],
  ['Gazipur', 'গাজীপুর'],
  ['Tongi', 'টঙ্গী'],
  ['Narayanganj', 'Narayangonj', 'নারায়ণগঞ্জ'],
  ['Chattogram', 'Chittagong', 'চট্টগ্রাম'],
  ['Agrabad', 'আগ্রাবাদ'],
  ['Khulshi', 'খুলশী'],
  ['Nasirabad', 'নাসিরাবাদ'],
  ['Halishahar', 'হালিশহর'],
  ["Cox's Bazar", 'Coxs Bazar', 'Cox’s Bazar', 'কক্সবাজার'],
  ['Cumilla', 'Comilla', 'কুমিল্লা'],
  ['Sylhet', 'সিলেট'],
  ['Zindabazar', 'জিন্দাবাজার'],
  ['Rajshahi', 'রাজশাহী'],
  ['Khulna', 'খুলনা'],
  ['Barishal', 'Barisal', 'বরিশাল'],
  ['Rangpur', 'রংপুর'],
  ['Mymensingh', 'ময়মনসিংহ'],
  ['Bogura', 'Bogra', 'বগুড়া'],
  ['Jashore', 'Jessore', 'যশোর'],
  ['Dinajpur', 'দিনাজপুর'],
  ['Tangail', 'টাঙ্গাইল'],
  ['Feni', 'ফেনী'],
  ['Noakhali', 'নোয়াখালী'],
  ['Kushtia', 'কুষ্টিয়া'],
  ['Pabna', 'পাবনা'],
  ['Faridpur', 'ফরিদপুর'],
  // Kinds of places
  ['Apartment', 'Flat', 'অ্যাপার্টমেন্ট', 'এপার্টমেন্ট', 'ফ্ল্যাট'],
  ['House', 'বাড়ি'],
  ['Shop', 'দোকান'],
  ['Land', 'জমি'],
  ['Commercial Space', 'Office', 'বাণিজ্যিক জায়গা', 'অফিস'],
];

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// য় and similar letters can be typed as one character or as two
const tidy = (text) => text.normalize('NFC').toLowerCase();

const GROUPS = AREAS.map((names) => ({
  names: names.map(tidy),
  // Both ways of storing the same letters
  pattern: `(?:${[...new Set(names.flatMap((name) => [name.normalize('NFC'), name]))].map(escape).join('|')})`,
}));
// Longest names first, so "Old Dhaka" is not read as "Dhaka"
const KNOWN = GROUPS.flatMap(({ names, pattern }) => names.map((name) => ({ name, pattern }))).sort(
  (a, b) => b.name.length - a.name.length
);
const ALL_NAMES = new RegExp(KNOWN.map(({ name }) => escape(name)).join('|'), 'g');
const PATTERN_OF = new Map(KNOWN.map(({ name, pattern }) => [name, pattern]));
const MIN_START = 3;

/** A pattern for a search text in which every known place matches in all its spellings. */
export const toAreaPattern = (text) => {
  const query = tidy(text);
  // While someone is still typing: "ধানম" is on its way to "ধানমন্ডি"
  const started =
    query.length >= MIN_START && !PATTERN_OF.has(query)
      ? KNOWN.filter(({ name }) => name.startsWith(query)).map(({ pattern }) => pattern)
      : [];

  let pattern = '';
  let end = 0;
  for (const match of query.matchAll(ALL_NAMES)) {
    pattern += escape(query.slice(end, match.index)) + PATTERN_OF.get(match[0]);
    end = match.index + match[0].length;
  }
  pattern += escape(query.slice(end));
  return [...new Set([pattern, ...started])].join('|');
};

const KINDS = ['Apartment', 'House', 'Shop', 'Land', 'Commercial Space'];
const FIRST_NAME = new Map(
  AREAS.filter(([first]) => !KINDS.includes(first)).flatMap((names) =>
    names.map((name) => [tidy(name), names[0]])
  )
);
// "Gulshan, Dhaka" is about Gulshan, whichever comes first
const CITIES = ['Dhaka', 'Chattogram', 'Sylhet', 'Khulna', 'Rajshahi'];

/** The one name of a place or a kind of place, when the text is exactly that, or null. */
export const knownName = (text) =>
  AREAS.find((names) => names.some((name) => tidy(name) === tidy(text).trim()))?.[0] || null;

/** The places named in a text, a quarter before its city. */
export const knownPlaces = (text) => {
  const names = (tidy(String(text || '')).match(ALL_NAMES) || [])
    .map((name) => FIRST_NAME.get(name))
    .filter(Boolean);
  const isCity = (name) => CITIES.includes(name);
  return [...names.filter((name) => !isCity(name)), ...names.filter(isCity)];
};

/** One name for the place in an address, however it is spelled, or else its first part. */
export const areaName = (address) =>
  knownPlaces(address)[0] ||
  String(address || '')
    .split(',')[0]
    .trim();
