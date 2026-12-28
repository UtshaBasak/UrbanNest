import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { openApp, tenant } from './render';

const member = { ...tenant, emailOn: true, emailConfirmed: true, mutedEmails: [] };
const phrase = `garden-${Date.now()}`;

describe('email', () => {
  it('asks for a reset link', async () => {
    const { sent } = openApp('/login', { replies: { 'POST /auth/forgot-password': {} } });
    await userEvent.click(await screen.findByRole('link', { name: 'Forgot your password?' }));
    await userEvent.type(await screen.findByLabelText('Email'), 'tara@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send me a link' }));
    expect(await screen.findByRole('heading', { name: 'Look in your inbox' })).toBeInTheDocument();
    expect(sent('POST /auth/forgot-password')[0].data).toEqual({ email: 'tara@example.com' });
  });

  it('sends the secret from the link with the new password', async () => {
    const { sent } = openApp('/reset-password#abc-123', {
      replies: { 'POST /auth/reset-password': { user: member } },
    });
    await userEvent.type(await screen.findByLabelText('New password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(sent('POST /auth/reset-password')).toHaveLength(0);
    await userEvent.clear(screen.getByLabelText('New password'));
    await userEvent.type(screen.getByLabelText('New password'), phrase);
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('heading', { name: 'Hello, Tara' })).toBeInTheDocument();
    expect(sent('POST /auth/reset-password')[0].data).toEqual({
      token: 'abc-123',
      newPassword: phrase,
    });
  });

  it('confirms an address only when asked to', async () => {
    const { sent } = openApp('/confirm-email#xyz', { replies: { 'POST /auth/confirm-email': {} } });
    const button = await screen.findByRole('button', { name: 'Confirm my address' });
    expect(sent('POST /auth/confirm-email')).toHaveLength(0);
    await userEvent.click(button);
    expect(await screen.findByText('Thank you, that is confirmed')).toBeInTheDocument();
    expect(sent('POST /auth/confirm-email')[0].data).toEqual({ token: 'xyz' });
  });

  it('lets people choose which emails they get', async () => {
    const { sent } = openApp('/profile-settings', {
      user: member,
      replies: { 'PUT /auth/me': ({ data }) => ({ user: { ...member, ...data } }) },
    });
    const reviews = await screen.findByRole('checkbox', { name: 'Reviews and ratings' });
    expect(reviews).toBeChecked();
    await userEvent.click(reviews);
    expect(sent('PUT /auth/me')[0].data).toEqual({ mutedEmails: ['reviews'] });
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(reviews).not.toBeChecked();
  });

  it('offers a new link until the address is confirmed', async () => {
    const { sent } = openApp('/dashboard', {
      user: { ...member, emailConfirmed: false },
      replies: { 'POST /auth/confirmation': {} },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Send me the link' }));
    expect(sent('POST /auth/confirmation')).toHaveLength(1);
  });
});
