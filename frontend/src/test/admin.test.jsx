import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { openApp, property, tenant } from './render';

const admin = { id: 'a1', name: 'Ada Admin', email: 'ada@example.com', role: 'admin' };
const page = (name, items) => ({
  [name]: items,
  pagination: { total: items.length, page: 1, pages: 1 },
});
const stats = {
  'GET /admin/stats': {
    stats: { pendingBookings: 3 },
    bookingsByStatus: {},
    trend: [{ month: '2026-01', bookings: 1, members: 1, listings: 1 }],
  },
};

describe('the admin panel', () => {
  it('opens for an administrator after signing in, with what is waiting', async () => {
    openApp('/login', { user: admin, replies: stats });
    expect(await screen.findByRole('heading', { level: 1, name: 'Admin panel' })).toBeVisible();
    const sections = screen.getByRole('navigation', { name: 'Admin panel' });
    expect(await within(sections).findByText('3')).toBeInTheDocument();
    expect(within(sections).getAllByRole('link')).toHaveLength(13);
  });

  it('is not there for anyone else', async () => {
    openApp('/dashboard?tab=admins', { user: tenant });
    expect(await screen.findByRole('heading', { name: 'Hello, Tara' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Admin panel' })).not.toBeInTheDocument();
  });

  it('cancels a booking with a reason', async () => {
    const booking = {
      _id: 'b1',
      status: 'approved',
      startDate: '2026-01-01',
      endDate: '2026-06-01',
      totalAmount: 1000,
      tenant: { _id: 't1', name: 'Tara Tenant' },
      property: property(),
    };
    const { sent } = openApp('/dashboard?tab=bookings', {
      user: admin,
      replies: {
        ...stats,
        'GET /admin/bookings': page('bookings', [booking]),
        'PUT /admin/bookings/b1/cancel': {},
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await userEvent.type(await screen.findByLabelText('Reason'), 'A fake listing');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel booking' }));
    await waitFor(() =>
      expect(sent('PUT /admin/bookings/b1/cancel')[0].data).toEqual({ reason: 'A fake listing' })
    );
  });

  it('shows hidden listings and brings one back', async () => {
    const { sent } = openApp('/dashboard?tab=properties', {
      user: admin,
      replies: {
        ...stats,
        'GET /admin/properties': ({ query }) =>
          page('properties', query.show === 'hidden' ? [property({ isActive: false })] : []),
        'PUT /admin/properties/p1/restore': {},
      },
    });
    await userEvent.selectOptions(await screen.findByLabelText('Show'), 'Hidden');
    await userEvent.click(await screen.findByRole('button', { name: 'Bring back' }));
    await waitFor(() => expect(sent('PUT /admin/properties/p1/restore')).toHaveLength(1));
  });

  it('asks before an announcement goes to a group', async () => {
    const { sent } = openApp('/dashboard?tab=announcements', {
      user: admin,
      replies: {
        ...stats,
        'GET /admin/announcements/audience': { people: 12, byEmail: 5 },
        'POST /admin/announcements': { people: 12, emails: 0 },
      },
    });
    expect(await screen.findByText('12 people, 5 of them by email')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Title'), 'Eid hours');
    await userEvent.type(screen.getByLabelText('Message'), 'We answer more slowly.');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(sent('POST /admin/announcements')).toHaveLength(0);
    const dialog = await screen.findByRole('dialog', { name: 'Send this to 12 people?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(sent('POST /admin/announcements')[0].data).toMatchObject({
        audience: 'everyone',
        title: 'Eid hours',
        byEmail: false,
      })
    );
  });
});
