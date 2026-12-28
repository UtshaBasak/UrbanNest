import crypto from 'node:crypto';
import Booking from '../models/Booking.js';
import LeaveRequest from '../models/LeaveRequest.js';
import Notification from '../models/Notification.js';
import Property from '../models/Property.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import UserRating from '../models/UserRating.js';
import Viewing from '../models/Viewing.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import RentPayment from '../models/RentPayment.js';
import { rentPeriods } from '../utils/rent.js';
import Agreement from '../models/Agreement.js';
import SavedSearch from '../models/SavedSearch.js';
import VerificationRequest from '../models/VerificationRequest.js';
import { settleBookings } from '../utils/bookingLifecycle.js';
import { writeNotice } from '../utils/notices.js';

// Made-up people and homes, for trying the site out. No real person or address is used, and the
// pictures are illustrations from frontend/public/demo.

const DAY_MS = 24 * 60 * 60 * 1000;

const PEOPLE = {
  admin: ['Site Admin', 'admin'],
  farhana: ['Farhana Rahman', 'owner'],
  imran: ['Imran Chowdhury', 'owner'],
  nusrat: ['Nusrat Jahan', 'owner'],
  tanvir: ['Tanvir Ahmed', 'tenant'],
  mitu: ['Mitu Das', 'tenant'],
  rafiq: ['Rafiq Islam', 'tenant'],
  sadia: ['Sadia Karim', 'tenant'],
};
// The three accounts to sign in with
const LOGINS = { admin: 'admin', farhana: 'owner', tanvir: 'tenant' };

const notice = (type, params) => ({
  type,
  params,
  ...writeNotice({ type, params }, 'en'),
});

const SHARED = ['Lift', 'Generator', 'Security guard', 'CCTV'];

// owner, title, type, location, [lat, lng], rent, beds, baths, sqft, status, scene, amenities, text
const HOMES = [
  [
    'farhana',
    'Lakeside flat with a wide balcony',
    'Apartment',
    'Dhanmondi, Dhaka',
    [23.7461, 90.3742],
    42000,
    3,
    3,
    1650,
    'Available',
    'apartment-1',
    [...SHARED, 'Balcony', 'Parking'],
    'A bright south-facing flat a short walk from Dhanmondi Lake. Three bedrooms, a separate dining room and a balcony wide enough for breakfast. Gas and water are included in the service charge.',
  ],
  [
    'farhana',
    'Sunny two-bedroom near the park',
    'Apartment',
    'Mirpur, Dhaka',
    [23.8069, 90.3687],
    22000,
    2,
    2,
    980,
    'Available',
    'apartment-2',
    ['Lift', 'Security guard', 'Balcony'],
    'On the fifth floor of a quiet building, five minutes from the metro station. Newly painted, with fitted wardrobes in both bedrooms.',
  ],
  [
    'imran',
    'Family house with a garden',
    'House',
    'Uttara, Dhaka',
    [23.8759, 90.3795],
    85000,
    5,
    4,
    3200,
    'Available',
    'house-1',
    ['Garden', 'Parking', 'Servant room', 'Roof access', 'CCTV'],
    'A two-storey house in a gated sector with a lawn, a mango tree and parking for two cars. The ground floor works well as a home office.',
  ],
  [
    'imran',
    'Compact studio for one',
    'Apartment',
    'Bashundhara, Dhaka',
    [23.8193, 90.4526],
    15000,
    1,
    1,
    450,
    'Available',
    'tower-1',
    ['Lift', 'Generator', 'Internet'],
    'A furnished studio close to the universities. Bed, desk, wardrobe and a small kitchen are included, so you can move in with a suitcase.',
  ],
  [
    'nusrat',
    'High-floor apartment with city views',
    'Apartment',
    'Gulshan, Dhaka',
    [23.7925, 90.4078],
    120000,
    4,
    4,
    2800,
    'Available',
    'tower-2',
    [...SHARED, 'Gym', 'Swimming pool', 'Parking'],
    'Fourteenth floor, corner unit. Floor-to-ceiling windows on two sides, a fitted kitchen and access to the pool and gym on the roof.',
  ],
  [
    'nusrat',
    'Corner shop on a busy road',
    'Shop',
    'Mohammadpur, Dhaka',
    [23.7658, 90.3589],
    35000,
    0,
    1,
    420,
    'Available',
    'shop-1',
    ['Shutter', 'Generator', 'Storage room'],
    'A ground-floor corner unit with glass on two sides and a small storage room at the back. Heavy foot traffic from the bazaar next door.',
  ],
  [
    'farhana',
    'Open-plan office floor',
    'Commercial Space',
    'Banani, Dhaka',
    [23.7937, 90.4066],
    180000,
    0,
    4,
    4200,
    'Pre-booking Available',
    'office-1',
    [...SHARED, 'Parking', 'Conference room'],
    'A full floor with a reception area, two meeting rooms and space for sixty desks. Ready from next month, and open for viewings now.',
  ],
  [
    'imran',
    'Hill-view flat in Khulshi',
    'Apartment',
    'Khulshi, Chattogram',
    [22.3638, 91.8103],
    38000,
    3,
    2,
    1500,
    'Available',
    'apartment-3',
    ['Lift', 'Generator', 'Balcony', 'Parking'],
    'Two balconies look out over the Khulshi hills. Quiet at night, with a school and a supermarket within walking distance.',
  ],
  [
    'nusrat',
    'Tin-roof cottage by the tea gardens',
    'House',
    'Sreemangal, Sylhet',
    [24.3065, 91.7296],
    18000,
    2,
    1,
    900,
    'Available',
    'house-2',
    ['Garden', 'Fireplace', 'Parking'],
    'A small cottage on the edge of a tea estate. Best for someone who works remotely and likes the sound of rain on a tin roof.',
  ],
  [
    'farhana',
    'Student flat, three single rooms',
    'Apartment',
    'Zindabazar, Sylhet',
    [24.8949, 91.8687],
    16500,
    3,
    1,
    850,
    'Available',
    'apartment-1',
    ['Internet', 'Security guard'],
    'Three single rooms with a shared kitchen, rented together. Close to the bus stand and several coaching centres.',
  ],
  [
    'imran',
    'Roadside plot for a warehouse',
    'Land',
    'Savar, Dhaka',
    [23.8583, 90.2667],
    60000,
    0,
    0,
    10800,
    'Available',
    'land-1',
    ['Boundary wall', 'Road access'],
    'Fifteen katha of filled land with a boundary wall and a wide gate. Trucks can enter straight from the highway.',
  ],
  [
    'nusrat',
    'New building, ready in spring',
    'Apartment',
    'Bashundhara, Dhaka',
    [23.8151, 90.4255],
    48000,
    3,
    3,
    1750,
    'Under Construction',
    'tower-1',
    [...SHARED, 'Parking', 'Playground'],
    'The building is nearly finished. Save it now and you will see here when it opens for booking.',
  ],
  [
    'farhana',
    'Garden flat for a small family',
    'Apartment',
    'Lalmatia, Dhaka',
    [23.7554, 90.3692],
    30000,
    2,
    2,
    1200,
    'Available',
    'house-1',
    ['Garden', 'Security guard', 'Parking'],
    'A ground-floor flat with its own strip of garden and a side entrance. Pets are welcome.',
  ],
  [
    'imran',
    'Showroom with a glass front',
    'Commercial Space',
    'Agrabad, Chattogram',
    [22.3246, 91.8119],
    95000,
    0,
    2,
    2100,
    'Available',
    'shop-1',
    ['Generator', 'CCTV', 'Parking'],
    'Double-height showroom on the main commercial road, with an office on the mezzanine.',
  ],
];
const ROOMS = [
  'living-room-1',
  'bedroom-1',
  'kitchen-1',
  'balcony-1',
  'living-room-2',
  'bedroom-2',
];
const NO_ROOMS = new Set(['Shop', 'Commercial Space', 'Land']);

const photos = (scene, type, index) =>
  [
    scene,
    ...(NO_ROOMS.has(type) ? [] : [0, 1, 2, 3].map((n) => ROOMS[(index + n) % ROOMS.length])),
  ].map((name) => `/demo/${name}.svg`);

// tenant, home (by index), start and end in days from today, status
const STAYS = [
  ['tanvir', 1, -400, -60, 'completed'],
  ['tanvir', 0, -45, 200, 'approved'],
  ['tanvir', 7, 230, 400, 'pending'],
  ['mitu', 0, -420, -80, 'completed'],
  ['mitu', 3, -30, 150, 'approved'],
  ['mitu', 2, 14, 380, 'pending'],
  ['rafiq', 4, -300, -20, 'completed'],
  ['rafiq', 12, 10, 190, 'pending'],
  ['rafiq', 8, -200, -120, 'completed'],
  ['sadia', 7, -250, -30, 'completed'],
  ['sadia', 2, -365, -5, 'completed'],
  ['sadia', 5, 20, 200, 'rejected'],
];

// tenant, home, stars, text
const REVIEWS = [
  [
    'tanvir',
    1,
    5,
    'Exactly as described, and the metro really is five minutes away. Farhana fixed a leaking tap the same day.',
  ],
  [
    'mitu',
    0,
    4,
    'Lovely light in the mornings and a friendly building. The lift was out for two days, otherwise perfect.',
  ],
  [
    'rafiq',
    4,
    5,
    'The view alone is worth it. Everything works, and moving in took one afternoon.',
  ],
  [
    'rafiq',
    8,
    4,
    'Peaceful and very green. The internet is slow when it rains, so plan your calls.',
  ],
  ['sadia', 7, 5, 'Quiet, clean and safe. I would rent from Imran again without thinking twice.'],
  [
    'sadia',
    2,
    4,
    'Plenty of space for the children and a garden they still ask about. The kitchen is a little dated.',
  ],
];

// who rates whom, as an owner or a tenant, stars, text
const RATINGS = [
  ['tanvir', 'farhana', 'owner', 5, 'Clear about costs from the first call, and quick to help.'],
  ['mitu', 'farhana', 'owner', 4, 'Friendly and fair.'],
  ['sadia', 'imran', 'owner', 5, 'Returned the deposit the day I moved out.'],
  ['rafiq', 'nusrat', 'owner', 4, 'Easy to reach and kept every promise.'],
  ['farhana', 'tanvir', 'tenant', 5, 'Paid on time and left the flat spotless.'],
  ['imran', 'sadia', 'tenant', 5, 'A considerate tenant. The neighbours miss her family.'],
  ['nusrat', 'rafiq', 'tenant', 4, 'Good communication throughout.'],
];

// A new phrase for every run, so no working password is ever published
export const createPassphrase = () => `nest-${crypto.randomBytes(5).toString('hex')}-1`;

const isEmpty = async () => !(await User.exists({})) && !(await Property.exists({}));

/**
 * Fill an empty database with the demo data. Refuses to touch one that already has accounts or
 * listings, so it can never mix with, or replace, real data.
 */
export const seedDatabase = async ({ passphrase, now = new Date() }) => {
  if (!(await isEmpty())) {
    throw new Error('This database already has accounts or listings, so nothing was added');
  }
  const day = (offset) => new Date(now.getTime() + offset * DAY_MS);

  const people = {};
  for (const [index, [key, [name, role]]] of Object.entries(PEOPLE).entries()) {
    people[key] = await User.create({
      name,
      role,
      email: `${LOGINS[key] || key}@example.com`,
      password: passphrase,
      emailConfirmedAt: new Date(),
      phone: `+88017000000${String(index + 10)}`,
    });
  }

  const homes = await Property.insertMany(
    HOMES.map(
      (
        [
          owner,
          title,
          type,
          location,
          [latitude, longitude],
          price,
          bedrooms,
          bathrooms,
          size,
          availabilityStatus,
          scene,
          amenities,
          description,
        ],
        index
      ) => ({
        owner: people[owner]._id,
        title,
        type,
        location,
        latitude,
        longitude,
        price,
        bedrooms,
        bathrooms,
        size,
        availabilityStatus,
        amenities,
        description,
        images: photos(scene, type, index),
        createdAt: day(-13 * (index + 1)),
        updatedAt: day(-index),
      })
    )
  );

  // Straight into the collection: the model rightly refuses stays that begin in the past
  const stays = STAYS.map(([tenant, home, start, end, status], index) => ({
    tenant: people[tenant]._id,
    property: homes[home]._id,
    startDate: day(start),
    endDate: day(end),
    monthlyRent: homes[home].price,
    totalAmount: Math.round((homes[home].price * (end - start)) / 30),
    status,
    message: 'Hello, I would like to rent this place. When could I come and see it?',
    ...(status === 'rejected' ? { rejectionReason: 'The unit was let to another shop' } : {}),
    createdAt: day(Math.min(start - 10, -index - 1)),
    updatedAt: day(Math.min(start - 7, -index)),
  }));
  const { insertedIds } = await Booking.collection.insertMany(stays);

  await Review.insertMany(
    REVIEWS.map(([tenant, home, rating, comment], index) => ({
      tenant: people[tenant]._id,
      property: homes[home]._id,
      rating,
      comment,
      ...(index === 0 ? { reply: { text: 'Thank you! Come back any time.', at: day(-2) } } : {}),
      createdAt: day(-3 * (index + 1)),
    }))
  );
  await Property.bulkWrite(
    homes.map(({ _id }, index) => ({
      updateOne: { filter: { _id }, update: { $set: { views: 8 + ((index * 37) % 90) } } },
    })),
    { timestamps: false }
  );
  await UserRating.insertMany(
    RATINGS.map(([rater, ratee, context, rating, comment], index) => ({
      rater: people[rater]._id,
      ratee: people[ratee]._id,
      context,
      rating,
      comment,
      createdAt: day(-4 * (index + 1)),
    }))
  );
  await LeaveRequest.create({
    booking: insertedIds[4],
    tenant: people.mitu._id,
    owner: people.imran._id,
    message: 'My new job starts in another city next month, so I need to move out early.',
  });
  await Notification.insertMany([
    {
      user: people.tanvir._id,
      ...notice('booking_approved', {
        home: homes[0].title,
        start: day(-45),
        end: day(200),
      }),
      link: '/dashboard?tab=bookings',
    },
    {
      user: people.farhana._id,
      ...notice('booking_requested', {
        name: 'Rafiq Islam',
        home: homes[12].title,
        start: day(10),
        end: day(190),
      }),
      link: '/dashboard?tab=bookings',
    },
  ]);
  await User.updateOne({ _id: people.imran._id }, { verifiedAt: day(-40) });
  await VerificationRequest.create({
    owner: people.farhana._id,
    note: 'All five homes are mine. You can call me on weekdays after four, or visit the Dhanmondi one.',
  });
  const chat = await Conversation.create({
    booking: insertedIds[1],
    tenant: people.tanvir._id,
    owner: people.farhana._id,
    lastText: 'Yes, Friday morning works. I will ask him to call you first.',
    lastSender: people.farhana._id,
    lastAt: day(-1),
    unreadTenant: 1,
  });
  await Message.insertMany(
    [
      ['tanvir', -2, 'Hello! The tap in the kitchen drips. Could someone look at it?'],
      ['farhana', -2, 'Sorry about that. I will send the plumber. Which day suits you?'],
      ['tanvir', -1.5, 'Friday morning would be best.'],
      ['farhana', -1, 'Yes, Friday morning works. I will ask him to call you first.'],
    ].map(([sender, days, text]) => ({
      conversation: chat._id,
      sender: people[sender]._id,
      text,
      createdAt: day(days),
    }))
  );
  await RentPayment.insertMany([
    {
      ...rentPeriods(stays[1])[0],
      booking: insertedIds[1],
      status: 'confirmed',
      method: 'bkash',
      paidOn: day(-44),
      confirmedAt: day(-43),
    },
    {
      ...rentPeriods(stays[1])[1],
      booking: insertedIds[1],
      status: 'paid',
      method: 'cash',
      paidOn: day(-14),
      note: 'Thank you!',
    },
  ]);
  await Agreement.create({
    booking: insertedIds[1],
    status: 'sent',
    ownerName: people.farhana.name,
    tenantName: people.tanvir.name,
    home: `${homes[0].title}, ${homes[0].location}`,
    startDate: stays[1].startDate,
    endDate: stays[1].endDate,
    monthlyRent: homes[0].price,
    deposit: homes[0].price * 2,
    purpose: 'Living, for the tenant and their family',
    bills: 'Gas and water are part of the service charge. The tenant pays for electricity.',
    rules:
      'No smoking inside.\nThe gate closes at eleven at night.\nPlease tell us before guests stay for more than a week.',
    ownerConfirmedAt: day(-46),
  });
  await SavedSearch.create({
    user: people.tanvir._id,
    name: '“Dhanmondi”, up to ৳45,000',
    params: { search: 'Dhanmondi', maxPrice: '45000' },
  });
  // Mornings, whatever the time zone of this computer
  const visit = (days, hour) => {
    const date = new Date(now.getTime() + days * DAY_MS).toISOString().slice(0, 10);
    return new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+06:00`);
  };
  await Viewing.insertMany(
    [
      ...[10, 11, 12].map((hour) => [1, visit(3, hour)]),
      ...[16, 17].map((hour) => [1, visit(4, hour)]),
    ].map(([home, startsAt]) => ({
      property: homes[home]._id,
      owner: homes[home].owner,
      startsAt,
    }))
  );
  await Viewing.create({
    property: homes[7]._id,
    owner: homes[7].owner,
    startsAt: visit(5, 11),
    status: 'booked',
    tenant: people.tanvir._id,
    bookedAt: day(-1),
    note: 'My wife will come too.',
  });
  await settleBookings(now);

  return {
    people: Object.keys(PEOPLE).length,
    homes: homes.length,
    logins: Object.values(LOGINS).map((login) => `${login}@example.com`),
  };
};
