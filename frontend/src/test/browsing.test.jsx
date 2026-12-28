import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { openApp, owner, property, tenant } from './render';

const listed = (...properties) => ({
  properties,
  pagination: { total: properties.length, page: 1, pages: 1 },
});

describe('the home page', () => {
  it('shows real counts and leaves out the empty ones', async () => {
    openApp('/', {
      replies: {
        'GET /stats': { listings: 12, owners: 1, reviews: 0 },
        'GET /properties': listed(property()),
      },
    });
    expect(await screen.findByText('12 listings')).toBeInTheDocument();
    expect(screen.getByText('1 owner')).toBeInTheDocument();
    expect(screen.queryByText('0 reviews')).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Lakeside flat' })).toBeInTheDocument();
  });

  it('searches with only the fields that were filled in', async () => {
    const { sent } = openApp('/');
    await userEvent.type(screen.getByLabelText('Where'), 'Sylhet');
    await userEvent.selectOptions(screen.getByLabelText('Type'), 'House');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByRole('heading', { name: 'House listings' })).toBeInTheDocument();
    expect(sent('GET /properties').at(-1).query).toMatchObject({ search: 'Sylhet', type: 'House' });
  });
});

describe('the list of homes', () => {
  it('takes its filters from the address, and each one can be removed', async () => {
    const { sent } = openApp('/properties?type=Shop&maxPrice=20000&page=2');
    await screen.findByText('No homes match');
    expect(sent('GET /properties')[0].query).toMatchObject({
      type: 'Shop',
      maxPrice: '20000',
      page: '2',
    });
    await userEvent.click(screen.getByRole('button', { name: /Up to ৳20,000/ }));
    await waitFor(() => {
      const { query } = sent('GET /properties').at(-1);
      expect([query.type, query.maxPrice, query.page]).toEqual(['Shop', undefined, '1']);
    });
  });

  it('offers to try again when it cannot load', async () => {
    let calls = 0;
    openApp('/properties', {
      replies: {
        'GET /properties': () => {
          calls += 1;
          return calls === 1 ? { status: 500, body: { message: 'Down' } } : listed(property());
        },
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Lakeside flat')).toBeInTheDocument();
  });
});

describe('a home', () => {
  const show = (fields, user) =>
    openApp('/properties/p1', {
      user,
      replies: {
        'GET /properties/p1': { property: property(fields) },
        'GET /reviews/property/p1': {
          reviews: [],
          stats: { averageRating: 0, totalReviews: 0 },
        },
        'GET /reviews/can-review/check': { canReview: false },
        'POST /bookings': { booking: { _id: 'b1' } },
      },
    });
  const pick = async (from, to) => {
    await userEvent.type(await screen.findByLabelText('Move in'), from);
    await userEvent.type(screen.getByLabelText('Move out'), to);
  };

  it('asks a visitor to sign in before booking', async () => {
    show();
    expect(await screen.findByRole('link', { name: 'Sign in to book' })).toBeInTheDocument();
  });

  it('shows the total and sends the request', async () => {
    const { sent } = show({}, tenant);
    await pick('2090-01-01', '2090-02-15');
    expect(screen.getByText('৳45,000')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ask to book' }));
    expect(await screen.findByText('Your request is with the owner')).toBeInTheDocument();
    expect(sent('POST /bookings')[0].data).toMatchObject({
      property: 'p1',
      startDate: '2090-01-01',
      endDate: '2090-02-15',
    });
  });

  it('will not send dates that are taken', async () => {
    show({ bookedPeriods: [{ startDate: '2090-01-10', endDate: '2090-03-01' }] }, tenant);
    await pick('2090-01-01', '2090-02-15');
    expect(screen.getByText(/Please choose other dates/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ask to book' })).toBeDisabled();
  });

  it('gives its owner the tools to manage it instead', async () => {
    show({}, owner);
    expect(await screen.findByRole('link', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Move in')).not.toBeInTheDocument();
  });

  it('says so when it does not exist', async () => {
    openApp('/properties/gone', {
      replies: { 'GET /properties/gone': { status: 404, body: { message: 'Not found' } } },
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'We could not find that' })
    ).toBeInTheDocument();
  });
});

describe('comparing', () => {
  it('puts the chosen homes side by side and forgets one on request', async () => {
    localStorage.setItem('compareProperties', '["p1","p2"]');
    openApp('/compare', {
      replies: {
        'GET /properties/p1': { property: property() },
        'GET /properties/p2': { property: property({ _id: 'p2', title: 'Hill house' }) },
      },
    });
    const table = await screen.findByRole('table');
    expect(await within(table).findByText('Hill house')).toBeInTheDocument();
    await userEvent.click(within(table).getByRole('button', { name: 'Remove Hill house' }));
    expect(within(table).queryByText('Hill house')).not.toBeInTheDocument();
    expect(localStorage.getItem('compareProperties')).toBe('["p1"]');
  });
});

describe('the search box', () => {
  it('suggests homes and people, and follows the keyboard', async () => {
    openApp('/about', {
      replies: {
        'GET /properties': listed(property()),
        'GET /users': { users: [{ _id: 'o1', name: 'Lamia Owner', role: 'owner' }] },
        'GET /users/o1': {
          user: { _id: 'o1', name: 'Lamia Owner', role: 'owner', createdAt: '2026-01-01' },
          properties: [],
          ratingSummary: { owner: { avg: 0, count: 0 } },
        },
      },
    });
    await userEvent.type(screen.getAllByRole('combobox')[0], 'la');
    expect(await screen.findByRole('option', { name: /Lakeside flat/ })).toBeInTheDocument();
    await screen.findByRole('option', { name: /Lamia Owner/ });
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamia Owner' })
    ).toBeInTheDocument();
  });
});

it('answers an unknown address with a way back', async () => {
  openApp('/nowhere');
  expect(await screen.findByText('There is nothing at this address')).toBeInTheDocument();
});
