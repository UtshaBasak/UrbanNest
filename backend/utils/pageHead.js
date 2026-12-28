import { siteUrl } from '../config/env.js';

// WhatsApp, Facebook, Messenger and Slack build the card for a shared link from the HTML the server
// sends, and run no scripts. The site sets its titles in the browser, so for them the server writes
// the title, text and picture of a listing into the page. Search engines read the same.

const SITE = 'UrbanNest';
const SHARE_IMAGE = { url: '/share.jpg', width: 1200, height: 630 };
const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;
const DESCRIPTION_LENGTH = 200;

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (text) => String(text).replace(/[&<>"']/g, (letter) => ENTITIES[letter]);
const meta = (kind, name, content) => `<meta ${kind}="${name}" content="${escape(content)}" />`;
// A "<" could close the script element early
const jsonLd = (data) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/** A picture every scraper can read: 1200 by 630 and JPEG when Cloudinary has the photo. */
const shareImage = ({ _id, images = [] }, site) => {
  const [photo = ''] = images;
  const hosted = CLOUDINARY.exec(photo);
  if (hosted) {
    return {
      ...SHARE_IMAGE,
      url: `${hosted[1]}c_fill,g_auto,w_1200,h_630,f_jpg,q_auto/${hosted[2]}`,
    };
  }
  if (photo.startsWith('data:')) return { url: `${site}/api/properties/${_id}/images/0` };
  // Not every scraper draws an SVG, and the demo pictures are nothing else
  if (photo.startsWith('https://')) return { url: photo };
  return { ...SHARE_IMAGE, url: site + SHARE_IMAGE.url };
};

const groupDigits = (number) => new Intl.NumberFormat('en-IN').format(number);

const describe = ({ price, type, location, description }) => {
  const facts = [`৳${groupDigits(price)} a month`, type, location].filter(Boolean).join(' · ');
  const text = `${facts}. ${description || ''}`.replace(/\s+/g, ' ').trim();
  return text.length > DESCRIPTION_LENGTH ? `${text.slice(0, DESCRIPTION_LENGTH - 1)}…` : text;
};

const listingData = (property, url, image) => ({
  '@context': 'https://schema.org',
  '@type': 'RealEstateListing',
  name: property.title,
  description: property.description,
  url,
  image: image.url,
  datePosted: property.createdAt,
  offers: {
    '@type': 'Offer',
    price: property.price,
    priceCurrency: 'BDT',
    businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut',
    availability: `https://schema.org/${property.availabilityStatus === 'Available' ? 'InStock' : 'OutOfStock'}`,
  },
  contentLocation: {
    '@type': 'Place',
    address: { '@type': 'PostalAddress', streetAddress: property.location, addressCountry: 'BD' },
    ...(Number.isFinite(property.latitude) && Number.isFinite(property.longitude)
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: property.latitude,
            longitude: property.longitude,
          },
        }
      : {}),
  },
});

const siteData = (site) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE,
  url: `${site}/`,
  inLanguage: ['en', 'bn'],
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${site}/properties?search={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
});

const imageTags = ({ url, width, height }, about) => [
  meta('property', 'og:image', url),
  ...(width
    ? [meta('property', 'og:image:width', width), meta('property', 'og:image:height', height)]
    : []),
  meta('property', 'og:image:alt', about),
  meta('name', 'twitter:card', 'summary_large_image'),
];

const OWN_TAGS =
  /\s*(?:<title>[^<]*<\/title>|<meta\s+(?:name="description"|property="og:(?:title|description|type)")[^>]*>)/g;
const append = (html, tags) => html.replace('</head>', () => `  ${tags.join('\n    ')}\n  </head>`);

/** The page for any address but a listing: the site's own card, with the full addresses it needs. */
export const writeSiteHead = (html, path) => {
  const site = siteUrl();
  const isHome = path === '/';
  const code = process.env.GOOGLE_SITE_VERIFICATION;
  return append(html, [
    ...imageTags({ ...SHARE_IMAGE, url: site + SHARE_IMAGE.url }, 'UrbanNest, property to rent'),
    ...(isHome ? [`<link rel="canonical" href="${escape(site)}/" />`, jsonLd(siteData(site))] : []),
    ...(isHome && code ? [meta('name', 'google-site-verification', code)] : []),
  ]);
};

/** The page of one listing, with its own title, text and picture. */
export const writeListingHead = (html, property) => {
  const site = siteUrl();
  const url = `${site}/properties/${property._id}`;
  const title = `${property.title} | ${SITE}`;
  const description = describe(property);
  const image = shareImage(property, site);
  return append(html.replace(OWN_TAGS, ''), [
    `<title>${escape(title)}</title>`,
    meta('name', 'description', description),
    `<link rel="canonical" href="${escape(url)}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', url),
    ...imageTags(image, property.title),
    jsonLd(listingData(property, url, image)),
  ]);
};
