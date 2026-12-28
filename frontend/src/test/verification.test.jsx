import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { openApp, owner, property } from './render';

const admin = { id: 'a1', name: 'Ada Admin', email: 'ada@example.com', role: 'admin' };

describe('verified owners', () => {
  it('ask for a check in their settings', async () => {
    let request = null;
    const { sent } = openApp('/profile-settings', {
      user: owner,
      replies: {
        'GET /verification/my': () => ({ verified: false, request }),
        'POST /verification': ({ data }) => {
          request = { ...data, status: 'pending' };
          return {};
        },
      },
    });
    await userEvent.type(await screen.findByLabelText('How can we check?'), 'Call me after five');
    await userEvent.click(screen.getByRole('button', { name: 'Ask for a check' }));
    expect(await screen.findByText(/Your request is waiting/)).toBeInTheDocument();
    expect(sent('POST /verification')[0].data).toEqual({ note: 'Call me after five' });
  });

  it('are decided on by an administrator', async () => {
    const waiting = {
      _id: 'v1',
      note: 'Call me',
      createdAt: '2026-01-01',
      owner: { _id: 'o1', name: 'Omar Owner', phone: '+88017', email: 'omar@example.com' },
      listings: [],
    };
    const { sent } = openApp('/dashboard?tab=verifications', {
      user: admin,
      replies: {
        'GET /admin/verifications': {
          verifications: [waiting],
          pagination: { total: 1, page: 1, pages: 1 },
        },
        'PUT /admin/verifications/v1': {},
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Verify' }));
    expect(sent('PUT /admin/verifications/v1')[0].data).toEqual({ decision: 'approve', note: '' });
  });

  it('show a badge on their listings', async () => {
    openApp('/properties/p1', {
      replies: {
        'GET /properties/p1': {
          property: property({ owner: { _id: 'o1', name: 'Omar Owner', verified: true } }),
        },
        'GET /reviews/property/p1': { reviews: [], stats: { totalReviews: 0 } },
      },
    });
    expect(await screen.findByText('Verified')).toBeInTheDocument();
  });
});
