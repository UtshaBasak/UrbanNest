import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { openApp, owner, property, tenant } from './render';

const admin = { id: 'a1', name: 'Asha Admin', email: 'asha@example.com', role: 'admin' };
const review = {
  _id: 'r1',
  rating: 4,
  comment: 'Quiet and clean.',
  createdAt: '2026-11-02T00:00:00.000Z',
  tenant: { _id: 't2', name: 'Rafi' },
};
const stats = { averageRating: 4, totalReviews: 1, spread: { 5: 0, 4: 1, 3: 0, 2: 0, 1: 0 } };
const page = (fields, reviews = [review]) => ({
  'GET /properties/p1': { property: property({ views: 12, saves: 3, ...fields }) },
  'GET /reviews/property/p1': { reviews, stats },
  'GET /reviews/can-review/check': { canReview: false },
  'GET /viewings/property/p1': { times: [], mine: null },
  'POST /properties/p1/view': {},
});

describe('a listing', () => {
  it('counts the look and shows how many others were interested', async () => {
    const { sent } = openApp('/properties/p1', { replies: page() });
    expect(await screen.findByText('Seen 12 times, saved by 3')).toBeInTheDocument();
    expect(sent('POST /properties/p1/view')).toHaveLength(1);
  });

  it('can be reported by a member, with a reason', async () => {
    const { sent } = openApp('/properties/p1', {
      user: tenant,
      replies: { ...page(), 'POST /reports': {} },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Report this listing' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('What is wrong?'), ' Fake photos ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent('POST /reports')[0].data).toEqual({
      kind: 'listing',
      target: 'p1',
      reason: 'Fake photos',
    });
  });

  it('asks visitors to sign in first, and offers its owner no report', async () => {
    openApp('/properties/p1', { replies: page() });
    expect(await screen.findByRole('link', { name: 'Report this listing' })).toBeInTheDocument();
  });

  it('tells a tenant when it is free again', async () => {
    const { sent } = openApp('/properties/p1', {
      user: tenant,
      replies: { ...page({ availabilityStatus: 'Booked' }), 'PUT /properties/p1/watch': {} },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Tell me when it is free' }));
    expect(sent('PUT /properties/p1/watch')).toHaveLength(1);
  });
});

describe('a review', () => {
  it('can be answered by the owner, and by nobody else', async () => {
    const { sent } = openApp('/properties/p1', {
      user: owner,
      replies: { ...page(), 'PUT /reviews/r1/reply': {} },
    });
    expect(await screen.findByText('Quiet and clean.')).toBeInTheDocument();
    expect(screen.queryByText('Report this listing')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Answer' }));
    await userEvent.type(screen.getByLabelText('Your answer'), 'Thank you!');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(sent('PUT /reviews/r1/reply')[0].data).toEqual({ text: 'Thank you!' })
    );
  });

  it('shows the answer to everyone', async () => {
    const reply = { text: 'New windows are in.', at: '2026-11-03T00:00:00.000Z' };
    openApp('/properties/p1', { user: tenant, replies: page({}, [{ ...review, reply }]) });
    expect(await screen.findByText('New windows are in.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Answer' })).not.toBeInTheDocument();
  });
});

describe('the reports in the admin panel', () => {
  it('can be closed, or the listing taken down with a reason', async () => {
    const item = {
      target: 'p1',
      kind: 'listing',
      count: 2,
      reports: [{ _id: 'c1', reason: 'Fake photos', createdAt: review.createdAt }],
      content: { title: 'Lakeside flat', text: 'Bright.', isLive: true, link: '/properties/p1' },
    };
    const none = { total: 0, page: 1, pages: 0 };
    const { sent } = openApp('/dashboard?tab=reports', {
      user: admin,
      replies: {
        'GET /admin/stats': { stats: {}, trend: [], bookingsByStatus: {} },
        'GET /admin/content-reports': { items: [item], pagination: none },
        'GET /admin/reports': { reports: [], pagination: none },
        'PUT /admin/content-reports/p1': {},
      },
    });
    expect(await screen.findByText('Fake photos')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Nothing is wrong' }));
    await userEvent.click(screen.getByRole('button', { name: 'Take it down' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Wrong photos');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Take it down' }));
    await waitFor(() => expect(sent('PUT /admin/content-reports/p1')).toHaveLength(2));
    expect(sent('PUT /admin/content-reports/p1').map(({ data }) => data)).toEqual([
      { decision: 'keep' },
      { decision: 'remove', reason: 'Wrong photos' },
    ]);
  });
});
