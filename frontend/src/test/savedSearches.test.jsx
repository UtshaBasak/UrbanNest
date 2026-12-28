import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { openApp, tenant } from './render';

it('saves the filters in use, and shows them as saved', async () => {
  const searches = [];
  const { sent } = openApp('/properties?type=Shop&maxPrice=30000&page=2', {
    user: tenant,
    replies: {
      'GET /saved-searches': () => ({ searches }),
      'POST /saved-searches': ({ data }) => {
        searches.push({ _id: 's1', ...data });
        return {};
      },
    },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Save this search' }));
  expect(await screen.findByRole('button', { name: 'Saved' })).toBeDisabled();
  expect(sent('POST /saved-searches')[0].data).toMatchObject({
    name: 'Shop, Up to ৳30,000',
    params: { type: 'Shop', maxPrice: '30000', search: '' },
  });
});

it('lists, pauses and opens a saved search', async () => {
  const search = {
    _id: 's1',
    name: 'Shops',
    params: { type: 'Shop' },
    paused: false,
    createdAt: '2026-01-01',
  };
  const { sent } = openApp('/saved-searches', {
    user: tenant,
    replies: { 'GET /saved-searches': { searches: [search] }, 'PUT /saved-searches/s1': {} },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Pause' }));
  await waitFor(() => expect(sent('PUT /saved-searches/s1')[0].data).toEqual({ paused: true }));
  await userEvent.click(screen.getByRole('link', { name: 'Show the properties' }));
  await waitFor(() => expect(sent('GET /properties')[0].query.type).toBe('Shop'));
});
