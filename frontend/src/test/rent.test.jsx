import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { openApp, owner, property, tenant } from './render';

const period = (index, status, fields) => ({
  index,
  from: '2026-01-01',
  to: '2026-01-31',
  amount: 30000,
  status,
  ...fields,
});
const rent = (isTenant, periods) => ({
  booking: { _id: 'b1', property: property() },
  other: { name: 'Someone' },
  isTenant,
  monthlyRent: 30000,
  paid: 0,
  open: 30000,
  periods,
});

it('the owner marks rent as paid', async () => {
  const { sent } = openApp('/bookings/b1/rent', {
    user: owner,
    replies: { 'GET /rent/b1': rent(false, [period(0, 'due')]), 'PUT /rent/b1/0/paid': {} },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Mark as paid' }));
  await userEvent.selectOptions(await screen.findByLabelText('Paid by'), 'bKash');
  await userEvent.click(screen.getAllByRole('button', { name: 'Mark as paid' }).at(-1));
  await waitFor(() =>
    expect(sent('PUT /rent/b1/0/paid')[0].data).toMatchObject({ method: 'bkash', amount: 30000 })
  );
});

it('the tenant confirms, and downloads the receipt of what is settled', async () => {
  const { sent } = openApp('/bookings/b1/rent', {
    user: tenant,
    replies: {
      'GET /rent/b1': rent(true, [
        period(0, 'confirmed', { method: 'cash', paidOn: '2026-01-02' }),
        period(1, 'paid', { method: 'cash', paidOn: '2026-02-02' }),
      ]),
      'PUT /rent/b1/1/confirm': {},
    },
  });
  expect(await screen.findByRole('link', { name: 'Receipt' })).toHaveAttribute(
    'href',
    '/api/rent/b1/0/receipt?language=en'
  );
  await userEvent.click(screen.getByRole('button', { name: 'Yes, I paid this' }));
  await waitFor(() => expect(sent('PUT /rent/b1/1/confirm')).toHaveLength(1));
});
