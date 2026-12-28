import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openApp, tenant } from './render';

const on = { 'GET /auth/options': { google: false, turnstile: 'site-1' } };
const phrase = `garden-${Date.now()}`;

// Cloudflare's script, played by this: the widgets drawn, oldest first
let widgets;
let scripts;
beforeEach(() => {
  widgets = [];
  scripts = [];
  vi.stubGlobal('turnstile', {
    render: (box, options) => widgets.push({ options, isThere: true }),
    remove: (id) => {
      widgets[id - 1].isThere = false;
    },
  });
  const append = document.head.append.bind(document.head);
  vi.spyOn(document.head, 'append').mockImplementation((node) => {
    if (node.tagName !== 'SCRIPT') return append(node);
    scripts.push(node.src);
    return queueMicrotask(() => (window.turnstile ? node.onload() : node.onerror()));
  });
});
afterEach(() => vi.restoreAllMocks());

const newest = async (count) => {
  await waitFor(() => expect(widgets).toHaveLength(count));
  return widgets[count - 1].options;
};
const fillIn = async () => {
  await userEvent.type(await screen.findByLabelText('Email'), 'tara@example.com');
  await userEvent.type(screen.getByLabelText('Password'), phrase);
};
const button = () => screen.getByRole('button', { name: 'Sign in' });

describe('the bot check', () => {
  // First, while the script has not been loaded by another test
  it('says so when it cannot load', async () => {
    window.turnstile = undefined;
    openApp('/login', { replies: on });
    expect(await screen.findByRole('alert')).toHaveTextContent('The security check could not load');
    expect(button()).toBeDisabled();
  });

  it('is not there when the site does not have it', async () => {
    const { sent } = openApp('/login', {
      replies: { 'GET /auth/options': { turnstile: null }, 'POST /auth/login': { user: tenant } },
    });
    await fillIn();
    await userEvent.click(button());
    await waitFor(() => expect(sent('POST /auth/login')).toHaveLength(1));
    expect(sent('POST /auth/login')[0].data).not.toHaveProperty('turnstileToken');
    expect(widgets).toEqual([]);
    expect(scripts).toEqual([]);
  });

  it('sends its token once, and asks for a new one after a refusal', async () => {
    const { sent } = openApp('/login', {
      replies: {
        ...on,
        'POST /auth/login': { status: 401, body: { message: 'Wrong email or password' } },
      },
    });
    await fillIn();
    const first = await newest(1);
    expect(first).toMatchObject({ sitekey: 'site-1', theme: 'light', language: 'en' });
    expect(button()).toBeDisabled();
    act(() => first.callback('token-1'));
    await userEvent.click(button());
    expect(await screen.findByText('Wrong email or password')).toBeInTheDocument();
    expect(sent('POST /auth/login')[0].data).toMatchObject({ turnstileToken: 'token-1' });

    const second = await newest(2);
    expect(widgets[0].isThere).toBe(false);
    expect(button()).toBeDisabled();
    act(() => second.callback('token-2'));
    expect(button()).toBeEnabled();
    act(() => second['expired-callback']());
    expect(button()).toBeDisabled();
  });

  it('recovers when a later try works', async () => {
    openApp('/login', { replies: on });
    const widget = await newest(1);
    act(() => widget['error-callback']('300030'));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    act(() => widget.callback('token-1'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(button()).toBeEnabled();
  });

  it.each([
    ['/register', 'Create account'],
    ['/forgot-password', 'Send me a link'],
  ])('is also on %s', async (path, name) => {
    openApp(path, { replies: on });
    const widget = await newest(1);
    expect(screen.getByRole('button', { name })).toBeDisabled();
    act(() => widget.callback('token-1'));
    expect(screen.getByRole('button', { name })).toBeEnabled();
  });

  it('sends the token with a forgotten password', async () => {
    const { sent } = openApp('/forgot-password', {
      replies: { ...on, 'POST /auth/forgot-password': {} },
    });
    await userEvent.type(await screen.findByLabelText('Email'), 'tara@example.com');
    const widget = await newest(1);
    act(() => widget.callback('token-1'));
    await userEvent.click(screen.getByRole('button', { name: 'Send me a link' }));
    expect(await screen.findByText('Look in your inbox')).toBeInTheDocument();
    expect(sent('POST /auth/forgot-password')[0].data).toEqual({
      email: 'tara@example.com',
      turnstileToken: 'token-1',
    });
  });
});
