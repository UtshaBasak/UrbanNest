import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { openApp, owner, property, tenant } from './render';

const facts = {
  ownerName: 'Omar Owner',
  tenantName: 'Tara Tenant',
  home: 'Lakeside flat, Dhanmondi',
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  monthlyRent: 30000,
};
const defaults = { deposit: 30000, noticeDays: 30, bills: '', rules: '' };
const booking = { _id: 'b1', property: property() };

it('the owner fills in the rest, agrees and sends it', async () => {
  let agreement = null;
  const { sent } = openApp('/bookings/b1/agreement', {
    user: owner,
    replies: {
      'GET /agreements/b1': () => ({
        booking,
        isTenant: false,
        canEdit: true,
        agreement,
        facts,
        defaults,
      }),
      'PUT /agreements/b1': ({ data }) => {
        agreement = {
          ...facts,
          ...data,
          status: 'sent',
          version: 1,
          ownerConfirmedAt: '2026-01-01',
        };
        return {};
      },
    },
  });
  await userEvent.type(await screen.findByLabelText('Rules for the property'), 'No smoking');
  await userEvent.click(screen.getByRole('button', { name: 'Agree and send' }));
  expect(await screen.findByText('Waiting for the tenant')).toBeInTheDocument();
  expect(sent('PUT /agreements/b1')[0].data).toEqual({
    purpose: 'Living, for the tenant and their family',
    deposit: 30000,
    noticeDays: 30,
    bills: '',
    rules: 'No smoking',
    send: true,
  });
});

it('the tenant agrees to the version on the screen', async () => {
  const { sent } = openApp('/bookings/b1/agreement', {
    user: tenant,
    replies: {
      'GET /agreements/b1': {
        booking,
        isTenant: true,
        canEdit: false,
        agreement: { ...facts, ...defaults, status: 'sent', version: 4 },
      },
      'PUT /agreements/b1/confirm': {
        status: 409,
        body: { message: 'The text has changed since you opened it.' },
      },
    },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'I agree' }));
  await userEvent.click((await screen.findAllByRole('button', { name: 'I agree' })).at(-1));
  expect(await screen.findByRole('alert')).toHaveTextContent('has changed');
  expect(sent('PUT /agreements/b1/confirm')[0].data).toEqual({ version: 4 });
  await waitFor(() => expect(sent('GET /agreements/b1').length).toBeGreaterThan(1));
});
