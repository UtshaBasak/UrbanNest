import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { openApp, owner, property, tenant } from './render';

const phrase = `garden-${Date.now()}`;
const booking = (fields = {}) => ({
  _id: 'b1',
  status: 'pending',
  startDate: '2090-01-01',
  endDate: '2090-02-01',
  totalAmount: 30000,
  tenant: { _id: 't1', name: 'Tara Tenant' },
  property: property(),
  ...fields,
});
const page = (name, items) => ({
  [name]: items,
  pagination: { total: items.length, page: 1, pages: 1 },
});

describe('signing in', () => {
  it('returns to the page that asked for it', async () => {
    const { sent } = openApp('/favourites', {
      replies: { 'POST /auth/login': { user: tenant } },
    });
    await userEvent.type(await screen.findByLabelText('Email'), 'tara@example.com');
    await userEvent.type(screen.getByLabelText('Password'), phrase);
    await userEvent.click(
      within(screen.getByRole('main')).getByRole('button', { name: 'Sign in' })
    );
    expect(await screen.findByRole('heading', { name: 'Favourites' })).toBeInTheDocument();
    expect(sent('POST /auth/login')).toHaveLength(1);
  });

  it('shows why it failed', async () => {
    openApp('/login', {
      replies: {
        'POST /auth/login': { status: 401, body: { message: 'Wrong email or password' } },
      },
    });
    await userEvent.type(await screen.findByLabelText('Email'), 'tara@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'nope');
    await userEvent.click(
      within(screen.getByRole('main')).getByRole('button', { name: 'Sign in' })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password');
  });

  it('fetches a new token when the old one is refused', async () => {
    let refusals = 0;
    const { sent } = openApp('/login', {
      replies: {
        'POST /auth/login': () => {
          refusals += 1;
          return refusals === 1
            ? { status: 403, body: { code: 'CSRF_INVALID' } }
            : { user: tenant };
        },
      },
    });
    await userEvent.type(await screen.findByLabelText('Email'), 'tara@example.com');
    await userEvent.type(screen.getByLabelText('Password'), phrase);
    await userEvent.click(
      within(screen.getByRole('main')).getByRole('button', { name: 'Sign in' })
    );
    expect(await screen.findByRole('heading', { name: 'Hello, Tara' })).toBeInTheDocument();
    expect(sent('POST /auth/login')).toHaveLength(2);
  });
});

describe('joining', () => {
  it('explains a weak password before sending anything', async () => {
    const { sent } = openApp('/register?role=owner');
    await userEvent.type(await screen.findByLabelText('Full name'), 'Omar Owner');
    await userEvent.type(screen.getByLabelText('Email'), 'omar@example.com');
    await userEvent.type(screen.getByLabelText('Phone'), '+8801700000000');
    await userEvent.type(screen.getByLabelText('Password'), 'weak');
    expect(screen.getByRole('radio', { name: /place to let/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByLabelText('Password')).toBeInvalid();
    expect(sent('POST /auth/register')).toHaveLength(0);
  });
});

describe('pages for one role', () => {
  it('tell the others whose page it is', async () => {
    openApp('/properties/new', { user: tenant });
    expect(await screen.findByText('This page is for owners')).toBeInTheDocument();
  });
});

describe("an owner's dashboard", () => {
  const replies = {
    'GET /properties/owner/o1': page('properties', [property()]),
    'GET /bookings/my': page('bookings', [booking()]),
    'GET /reviews/my-properties': page('reviews', []),
    'PUT /bookings/b1/status': { booking: booking({ status: 'rejected' }) },
    'DELETE /properties/p1': {},
  };

  it('sends a decision with its reason', async () => {
    const { sent } = openApp('/dashboard?tab=bookings', { user: owner, replies });
    await userEvent.click(await screen.findByRole('button', { name: 'Decline' }));
    await userEvent.type(screen.getByLabelText('Reason (optional)'), 'Already promised');
    await userEvent.click(screen.getByRole('button', { name: 'Decline request' }));
    await waitFor(() => expect(sent('PUT /bookings/b1/status')).toHaveLength(1));
    expect(sent('PUT /bookings/b1/status')[0].data).toEqual({
      status: 'rejected',
      rejectionReason: 'Already promised',
    });
  });

  it('asks before removing a listing', async () => {
    const { sent } = openApp('/dashboard', { user: owner, replies });
    const remove = await screen.findByRole('button', { name: 'Remove Lakeside flat' });
    await userEvent.click(remove);
    await userEvent.click(await screen.findByRole('button', { name: 'Keep it' }));
    expect(sent('DELETE /properties/p1')).toHaveLength(0);
    await userEvent.click(remove);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove listing' }));
    await waitFor(() => expect(sent('DELETE /properties/p1')).toHaveLength(1));
  });
});

describe('editing a listing', () => {
  it('keeps the photos, clears what was emptied, and opens the listing', async () => {
    const { sent } = openApp('/properties/p1/edit', {
      user: owner,
      replies: {
        'GET /properties/p1': { property: property() },
        'PUT /properties/p1': { property: property() },
        'GET /reviews/property/p1': { reviews: [], stats: { averageRating: 0, totalReviews: 0 } },
      },
    });
    await userEvent.clear(await screen.findByLabelText('Size (sq ft)'));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { name: 'About this place' })).toBeInTheDocument();
    expect(sent('PUT /properties/p1')[0].data).toMatchObject({
      images: ['/demo/apartment-1.svg'],
      price: 30000,
      size: null,
    });
  });
});

describe('settings', () => {
  it('sends only what changed', async () => {
    const { sent } = openApp('/profile-settings', {
      user: { ...tenant, phone: '+8801700000000', profileImage: '/api/users/t1/avatar?v=1' },
      replies: { 'PUT /users/t1': { user: { ...tenant, name: 'Tara T' } } },
    });
    const name = await screen.findByLabelText('Full name');
    expect(screen.getByRole('button', { name: 'Save profile' })).toBeDisabled();
    await userEvent.clear(name);
    await userEvent.type(name, 'Tara T');
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(() => expect(sent('PUT /users/t1')).toHaveLength(1));
    expect(sent('PUT /users/t1')[0].data).toEqual({ name: 'Tara T' });
  });
});

describe('leaving early', () => {
  it('explains when the booking in the link cannot be ended', async () => {
    openApp('/leave-requests/new?bookingId=old', {
      user: tenant,
      replies: { 'GET /bookings/my': page('bookings', [booking({ status: 'approved' })]) },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('not approved any more');
    expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled();
  });
});
