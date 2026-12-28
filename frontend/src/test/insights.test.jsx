import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { reportError } from '../utils/reportError';
import { openApp } from './render';

const admin = { id: 'a1', name: 'Asha Admin', email: 'asha@example.com', role: 'admin' };
const pair = (now, before) => ({ now, before });
const insights = {
  totals: {
    views: pair(40, null),
    searches: pair(12, 3),
    bookings: pair(4, 2),
    members: pair(5, 5),
    listings: pair(1, 0),
  },
  listings: [{ _id: 'p1', title: 'Lakeside flat', views: 21, saves: 3, bookings: 2 }],
  areas: [{ name: 'Dhanmondi', listings: 2, averageRent: 30000, views: 25, bookings: 3 }],
  types: [{ name: 'Shop', listings: 1, averageRent: 9000, views: 5, bookings: 0 }],
  searches: [{ text: 'dhanmondi', count: 6, found: 2 }],
  missing: [],
};

describe('insights', () => {
  it('show numbers, places and searches, for the period that is chosen', async () => {
    const { sent } = openApp('/dashboard?tab=insights', {
      user: admin,
      replies: { 'GET /admin/stats': { stats: {} }, 'GET /admin/insights': insights },
    });
    expect(await screen.findByRole('link', { name: 'Lakeside flat' })).toBeInTheDocument();
    expect(screen.getByText('6 times, 2 found')).toBeInTheDocument();
    expect(screen.getByText('3 in the period before')).toBeInTheDocument();
    expect(screen.getByText('Every search found something.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => expect(sent('GET /admin/insights').at(-1).query).toEqual({ days: '7' }));
  });
});

describe('what the browser tells by itself', () => {
  it('is a search that was sent, not one being typed', async () => {
    const { sent } = openApp('/properties?search=Mirpur', { replies: { 'POST /searches': {} } });
    await waitFor(() => expect(sent('POST /searches')).toHaveLength(1));
    expect(sent('POST /searches')[0].data).toEqual({ text: 'Mirpur' });
    await userEvent.type(await screen.findByLabelText('Area, title or ID'), ' 10');
    expect(sent('POST /searches')).toHaveLength(1);
  });

  it('is an error, once, with the path only', async () => {
    const { sent } = openApp('/about', { replies: { 'POST /client-errors': {} } });
    window.history.replaceState(null, '', '/reset-password?a=1#secret');
    reportError(new Error('x is undefined'));
    reportError(new Error('x is undefined'));
    await waitFor(() => expect(sent('POST /client-errors')).toHaveLength(1));
    expect(sent('POST /client-errors')[0].data).toMatchObject({
      message: 'x is undefined',
      page: '/reset-password',
    });
    expect(JSON.stringify(sent('POST /client-errors'))).not.toContain('secret');
    window.history.replaceState(null, '', '/');
  });
});
