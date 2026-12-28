import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { openApp, owner, property, tenant } from './render';

// Ten in the morning in Bangladesh
const slot = { _id: 'v1', startsAt: '2090-03-06T04:00:00.000Z' };
const homePage = (viewings) => ({
  'GET /properties/p1': { property: property() },
  'GET /reviews/property/p1': { reviews: [], stats: { totalReviews: 0 } },
  'GET /reviews/can-review/check': { canReview: false },
  'GET /viewings/property/p1': viewings,
});

it('a tenant takes a time on the page of a home', async () => {
  let mine = null;
  const { sent } = openApp('/properties/p1', {
    user: tenant,
    replies: {
      ...homePage(() => ({ times: mine ? [] : [slot], mine })),
      'PUT /viewings/v1/book': () => {
        mine = slot;
        return {};
      },
    },
  });
  const panel = await screen.findByRole('region', { name: 'Viewings' });
  expect(within(panel).getByText(/^Monday,? 6 Mar/)).toBeInTheDocument();
  await userEvent.click(within(panel).getByRole('button', { name: /^10:00/ }));
  await userEvent.click(await screen.findByRole('button', { name: 'Take this time' }));
  expect(await screen.findByText(/You are coming on Monday,? 6 Mar/)).toBeInTheDocument();
  expect(sent('PUT /viewings/v1/book')).toHaveLength(1);
});

it('a listing without times shows nothing about them', async () => {
  openApp('/properties/p1', { replies: homePage({ times: [], mine: null }) });
  expect(await screen.findByRole('region', { name: 'Book this property' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Viewings' })).not.toBeInTheDocument();
});

it('an owner offers several times in a row, in Bangladesh time', async () => {
  const { sent } = openApp('/viewings', {
    user: owner,
    replies: {
      'GET /viewings/my': { upcoming: [], past: [] },
      'GET /properties/owner/o1': {
        properties: [property()],
        pagination: { total: 1, page: 1, pages: 1 },
      },
      'POST /viewings': {},
    },
  });
  fireEvent.change(await screen.findByLabelText('Day'), { target: { value: '2090-03-06' } });
  await userEvent.selectOptions(screen.getByLabelText('Number of visits'), '2');
  await screen.findByRole('option', { name: 'Lakeside flat' });
  await userEvent.click(screen.getByRole('button', { name: 'Offer 2 times' }));
  await waitFor(() =>
    expect(sent('POST /viewings')[0].data).toEqual({
      property: 'p1',
      times: ['2090-03-06T04:00:00.000Z', '2090-03-06T04:30:00.000Z'],
    })
  );
});
