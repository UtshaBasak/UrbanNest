import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { createQueryClient } from '../api/queryClient';
import App from '../App';
import { ConfirmProvider } from '../components/ui/ConfirmProvider';
import { AuthProvider } from '../context/AuthContext';

const answer = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const none = { total: 0, page: 1, pages: 0 };
const DEFAULTS = {
  'GET /csrf-token': { csrfToken: 'token' },
  'GET /stats': { listings: 0 },
  'GET /properties': { properties: [], pagination: none },
  'GET /properties/facets': { types: [], areas: [] },
  'GET /properties/top-rated': { properties: [] },
  'GET /properties/suggested': [],
  'GET /saved-searches': { searches: [] },
  'GET /notifications/my': { notifications: [], unread: 0, unreadMessages: 0, pagination: none },
  'GET /users/me/favourites': { favourites: [] },
  'GET /bookings/my': { bookings: [], pagination: none },
  'GET /reviews/my': { reviews: [], pagination: none },
};

/**
 * Open the real app at an address, with the API played by `replies`: "METHOD /path" to the data it
 * answers with, a function of the request, or `{ status, body }` for a failure.
 * Returns every request the app made.
 */
export const openApp = (path, { user = null, replies = {} } = {}) => {
  const requests = [];
  const known = { ...DEFAULTS, 'GET /auth/session': { user }, ...replies };
  vi.stubGlobal('fetch', async (url, { method = 'GET', body } = {}) => {
    const address = new URL(url, 'http://localhost');
    const key = `${method} ${address.pathname.replace('/api', '')}`;
    const request = {
      key,
      query: Object.fromEntries(address.searchParams),
      data: body && JSON.parse(body),
    };
    requests.push(request);
    if (!(key in known)) return answer(404, { message: `No reply for ${key}` });
    const reply = typeof known[key] === 'function' ? known[key](request) : known[key];
    return reply?.status ? answer(reply.status, reply.body) : answer(200, { data: reply });
  });
  render(
    <QueryClientProvider client={createQueryClient({ retry: false })}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { requests, sent: (key) => requests.filter((request) => request.key === key) };
};

export const tenant = { id: 't1', name: 'Tara Tenant', email: 'tara@example.com', role: 'tenant' };
export const owner = { id: 'o1', name: 'Omar Owner', email: 'omar@example.com', role: 'owner' };

export const property = (fields = {}) => ({
  _id: 'p1',
  propertyId: 'ABCD1234',
  title: 'Lakeside flat',
  description: 'A bright flat by the lake.',
  location: 'Dhanmondi, Dhaka',
  price: 30000,
  bedrooms: 2,
  bathrooms: 1,
  size: 900,
  type: 'Apartment',
  availabilityStatus: 'Available',
  amenities: ['Lift'],
  images: ['/demo/apartment-1.svg'],
  owner: { _id: 'o1', name: 'Omar Owner', email: 'omar@example.com', phone: '+8801700000000' },
  bookedPeriods: [],
  averageRating: 0,
  totalReviews: 0,
  ...fields,
});
