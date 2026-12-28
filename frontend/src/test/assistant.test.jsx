import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { openApp, property } from './render';

const on = { 'GET /auth/options': { google: false, turnstile: null, assistant: true } };
const openChat = async () =>
  userEvent.click(await screen.findByRole('button', { name: 'Ask UrbanNest' }));

describe('the assistant', () => {
  it('is not there when the site does not have it', async () => {
    const { sent } = openApp('/login', { replies: { 'GET /auth/options': { assistant: false } } });
    await screen.findByLabelText('Email');
    await waitFor(() => expect(sent('GET /auth/options')).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Ask UrbanNest' })).not.toBeInTheDocument();
  });

  it('answers with text and places, and remembers the conversation while it is open', async () => {
    const answer = { text: 'One flat fits.', listings: [property()] };
    const { sent } = openApp('/about', { replies: { ...on, 'POST /assistant': answer } });
    await openChat();
    await userEvent.type(await screen.findByLabelText('Your question'), 'A flat in Dhanmondi');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('One flat fits.')).toBeInTheDocument();
    const card = screen.getByRole('link', { name: /Lakeside flat/ });
    expect(card).toHaveAttribute('href', '/properties/p1');

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await openChat();
    expect(await screen.findByText('One flat fits.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Your question'), 'Cheaper?{Enter}');
    await waitFor(() => expect(sent('POST /assistant')).toHaveLength(2));
    expect(sent('POST /assistant')[1].data.messages).toEqual([
      { role: 'user', text: 'A flat in Dhanmondi' },
      { role: 'assistant', text: 'One flat fits.' },
      { role: 'user', text: 'Cheaper?' },
    ]);
  });

  it('gives the question back when it could not be sent', async () => {
    const refusal = { status: 429, body: { message: 'That is enough for today.' } };
    openApp('/about', { replies: { ...on, 'POST /assistant': refusal } });
    await openChat();
    await userEvent.click(await screen.findByRole('button', { name: 'How do I book a place?' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That is enough for today.');
    expect(screen.getByLabelText('Your question')).toHaveValue('How do I book a place?');
  });
});
