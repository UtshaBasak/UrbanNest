import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { loadLanguage } from '../i18n';

it('shows a page in Bangla, and tells the server', async () => {
  // As main.jsx does it: the language first, then the app
  await loadLanguage('bn');
  const { openApp, property, tenant } = await import('./render');
  const app = openApp('/properties', {
    user: tenant,
    replies: {
      'GET /properties': {
        properties: [property({ type: 'Shop' })],
        pagination: { total: 1, page: 1, pages: 1 },
      },
      'PUT /auth/me': { user: tenant },
    },
  });
  expect(await screen.findByRole('heading', { name: 'ভাড়ার প্রপার্টি' })).toBeInTheDocument();
  expect(await screen.findByText('১টি বিজ্ঞাপন পাওয়া গেছে')).toBeInTheDocument();
  expect(screen.getByText('খালি আছে', { selector: '.badge' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('lang', 'en');
  // The stored value stays English in the filter
  expect(screen.getByRole('option', { name: 'দোকান' })).toHaveValue('Shop');
  expect(app.sent('PUT /auth/me')[0].data).toEqual({ language: 'bn' });
});

it('translates the type on the screen, and never in a request', async () => {
  await loadLanguage('bn');
  const { openApp, property } = await import('./render');
  const app = openApp('/properties/p1', {
    replies: {
      'GET /properties/p1': { property: property({ type: 'Land' }) },
      'GET /reviews/property/p1': { reviews: [], stats: { totalReviews: 0 } },
      'GET /viewings/property/p1': { times: [], mine: null },
    },
  });
  expect(await screen.findByText('জমি · আইডি ABCD1234')).toBeInTheDocument();
  await waitFor(() => expect(app.sent('GET /properties')[0].query.type).toBe('Land'));
});
