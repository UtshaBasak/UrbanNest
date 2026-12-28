import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openApp, tenant } from './render';

const popular = { 'GET /searches/popular': { popular: ['Gulshan', 'Mirpur'] } };
const box = () => screen.findAllByRole('combobox', { name: 'Search properties and people' });

describe('the search box', () => {
  beforeEach(() => localStorage.clear());

  it('offers your last searches and popular places before you type', async () => {
    localStorage.setItem('recentSearches', JSON.stringify(['mirpur', 'lake view']));
    openApp('/about', { replies: popular });
    const [field] = await box();
    await userEvent.click(field);
    const list = await screen.findByRole('listbox');
    await within(list).findByText('Gulshan');
    expect(
      within(list)
        .getAllByRole('option')
        .map((item) => item.textContent)
    ).toEqual(['mirpurYou searched for this', 'lake viewYou searched for this', 'GulshanPopular']);
    await userEvent.click(within(list).getByRole('button', { name: 'Forget my searches' }));
    expect(within(list).queryByText('lake view')).not.toBeInTheDocument();
  });

  it('remembers a search that was sent', async () => {
    openApp('/properties?search=Banani', { replies: popular });
    await waitFor(() => expect(localStorage.getItem('recentSearches')).toBe('["Banani"]'));
  });
});

describe('a new password', () => {
  it('has its rules ticked off', async () => {
    openApp('/register');
    const rules = await screen.findByRole('list', { name: 'Your password needs' });
    expect(within(rules).queryByText('done')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Password'), 'garden');
    expect(within(rules).getAllByText('done')).toHaveLength(1);
    await userEvent.type(screen.getByLabelText('Password'), '-2026');
    expect(within(rules).getAllByText('done')).toHaveLength(3);
  });
});

describe('inviting a friend', () => {
  it('sends the address and shows what is left', async () => {
    const { sent } = openApp('/profile-settings', {
      user: { ...tenant, emailOn: true, emailConfirmed: true, mutedEmails: [] },
      replies: {
        'GET /auth/safety': {},
        'GET /invites': { sent: 2, joined: 1, left: 8 },
        'POST /invites': {},
      },
    });
    expect(await screen.findByText('2 invited, 1 joined. 8 left today.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Their email'), 'rafi@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send the invitation' }));
    await waitFor(() => expect(sent('GET /invites')).toHaveLength(2));
    expect(sent('POST /invites')[0].data).toEqual({ email: 'rafi@example.com' });
  });
});

describe('a long page', () => {
  it('has a way back to the top', async () => {
    openApp('/about');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: 'Back to the top' })).not.toBeInTheDocument();
    window.scrollY = 2000;
    act(() => window.dispatchEvent(new Event('scroll')));
    const scroll = vi.spyOn(window, 'scrollTo');
    await userEvent.click(screen.getByRole('button', { name: 'Back to the top' }));
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    window.scrollY = 0;
  });
});
