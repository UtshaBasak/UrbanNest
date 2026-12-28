import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { rememberReturn } from '../utils/googleReturn';
import { openApp, owner, tenant } from './render';

const options = { 'GET /auth/options': { google: true } };
const person = { name: 'Nadia Islam', email: 'nadia@example.com' };
const phrase = `garden-${Date.now()}`;

afterEach(() => sessionStorage.clear());

describe('signing in with Google', () => {
  it.each(['/login', '/register'])('is offered on %s when the site has it', async (path) => {
    openApp(path, { replies: options });
    const link = await screen.findByRole('link', { name: 'Continue with Google' });
    expect(link).toHaveAttribute('href', '/api/auth/google');
  });

  it('is not offered when the site does not have it', async () => {
    const { sent } = openApp('/login', { replies: { 'GET /auth/options': { google: false } } });
    expect(await screen.findByLabelText('Email')).toBeInTheDocument();
    expect(sent('GET /auth/options')).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Continue with Google' })).not.toBeInTheDocument();
  });

  it('goes back to the page that asked for it', async () => {
    rememberReturn('/profile-settings');
    openApp('/login#google=done', { user: tenant });
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });

  it('says what went wrong', async () => {
    openApp('/login#google=cancelled', { replies: options });
    expect(await screen.findByRole('alert')).toHaveTextContent('You did not finish at Google.');
  });

  it('tells people when their old password stopped working', async () => {
    openApp('/login#google=new-password', { user: { ...tenant, passwordSet: false } });
    expect(await screen.findByText(/its old password no longer works/)).toBeInTheDocument();
  });

  it('asks someone new for a phone number and a role', async () => {
    const { sent } = openApp('/register/google', {
      replies: { 'GET /auth/google/new': person, 'POST /auth/google/new': { user: owner } },
    });
    expect(await screen.findByLabelText('Full name')).toHaveValue('Nadia Islam');
    expect(screen.getByLabelText('Email')).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: /I have a place to let/ }));
    await userEvent.type(screen.getByLabelText('Phone'), '01712345678');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(sent('POST /auth/google/new')[0].data).toEqual({
      name: 'Nadia Islam',
      phone: '01712345678',
      role: 'owner',
    });
  });

  it('lets someone start again when it took too long', async () => {
    const message = 'This took too long. Please continue with Google again.';
    openApp('/register/google', {
      replies: { 'GET /auth/google/new': { status: 400, body: { message } } },
    });
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start again' })).toHaveAttribute('href', '/register');
  });

  it('does not ask for a password that does not exist', async () => {
    const { sent } = openApp('/profile-settings', {
      user: { ...tenant, passwordSet: false },
      replies: { 'PUT /auth/password': {} },
    });
    await userEvent.type(await screen.findByLabelText('New password'), phrase);
    expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Choose a password' }));
    expect(await screen.findByLabelText('Current password')).toBeInTheDocument();
    expect(sent('PUT /auth/password')[0].data.newPassword).toBe(phrase);
  });
});
