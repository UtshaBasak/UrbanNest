import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { openApp, tenant } from './render';

const phrase = `garden-${Date.now()}`;

describe('signing in with a code', () => {
  it('asks for the code after the password', async () => {
    const { sent } = openApp('/login', {
      replies: {
        'POST /auth/login': { needsCode: true },
        'POST /auth/login/code': { user: tenant },
        'POST /auth/login/code/again': {},
      },
    });
    await userEvent.type(await screen.findByLabelText('Email'), 'tara@example.com');
    await userEvent.type(screen.getByLabelText('Password'), phrase);
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await userEvent.type(await screen.findByLabelText('Code'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Send another code' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Hello, Tara' })).toBeInTheDocument();
    expect(sent('POST /auth/login/code')[0].data).toEqual({ code: '123456' });
    expect(sent('POST /auth/login/code/again')).toHaveLength(1);
  });

  it('asks for it after Google too, and lets people go back', async () => {
    openApp('/login#google=code');
    expect(await screen.findByLabelText('Code')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
  });
});

describe('safety in the settings', () => {
  const open = (safety, replies = {}) =>
    openApp('/profile-settings', {
      user: { ...tenant, passwordSet: true, mutedEmails: [] },
      replies: { 'GET /auth/safety': safety, ...replies },
    });

  it('turns two-step sign-in on with the password', async () => {
    const { sent } = open(
      { twoStep: false, canTurnOn: true },
      { 'PUT /auth/two-step': { twoStep: true } }
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Current password'), phrase);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Turn on' }));
    expect(await screen.findByRole('button', { name: 'Turn off' })).toBeInTheDocument();
    expect(sent('PUT /auth/two-step')[0].data).toEqual({ on: true, password: phrase });
  });

  it('does not offer it without a confirmed address', async () => {
    open({ twoStep: false, canTurnOn: false });
    const copy = await screen.findByRole('link', { name: 'Download' });
    expect(copy).toHaveAttribute('href', '/api/auth/me/export');
    expect(screen.queryByText('Two-step sign-in')).not.toBeInTheDocument();
  });

  it('signs out other devices after asking', async () => {
    const { sent } = open({}, { 'POST /auth/sign-out-others': {} });
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out the others' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign out the others' }));
    await waitFor(() => expect(sent('POST /auth/sign-out-others')).toHaveLength(1));
  });
});
