import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { openApp, property, tenant } from './render';

const thread = (messages, fields = {}) => ({
  booking: {
    _id: 'b1',
    status: 'approved',
    startDate: '2026-01-01',
    endDate: '2026-06-01',
    property: property(),
  },
  other: { _id: 'o1', name: 'Omar Owner' },
  messages,
  hasMore: false,
  blockedByMe: false,
  canWrite: true,
  ...fields,
});
const first = { _id: 'm1', sender: 'o1', text: 'Welcome!', createdAt: '2026-01-02T10:00:00Z' };

it('sends a message with Enter, and keeps a new line with Shift', async () => {
  const messages = [first];
  const { sent } = openApp('/messages/b1', {
    user: tenant,
    replies: {
      'GET /messages/b1': () => thread([...messages]),
      'POST /messages/b1': ({ data }) => {
        messages.push({ ...first, _id: 'm2', sender: 't1', text: data.text });
        return {};
      },
    },
  });
  const field = await screen.findByLabelText('Your message');
  await userEvent.type(field, 'Thank you{Shift>}{Enter}{/Shift}See you soon{Enter}');
  const log = screen.getByRole('log');
  expect(await within(log).findByText(/See you soon/)).toBeInTheDocument();
  expect(sent('POST /messages/b1')[0].data).toEqual({ text: 'Thank you\nSee you soon' });
  await waitFor(() => expect(field).toHaveValue(''));
  // Once for the page, and again after the conversation was read
  expect(sent('GET /notifications/my').length).toBeGreaterThan(1);
});

it('blocks after asking, and hides the field', async () => {
  let blockedByMe = false;
  openApp('/messages/b1', {
    user: tenant,
    replies: {
      'GET /messages/b1': () => thread([first], { blockedByMe, canWrite: !blockedByMe }),
      'PUT /messages/b1/block': () => {
        blockedByMe = true;
        return {};
      },
    },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Block Omar Owner' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Block' }));
  expect(await screen.findByText(/You blocked Omar Owner/)).toBeInTheDocument();
  expect(screen.queryByLabelText('Your message')).not.toBeInTheDocument();
});

it('lists conversations, and counts the unread ones in the header', async () => {
  openApp('/messages', {
    user: tenant,
    replies: {
      'GET /notifications/my': { notifications: [], unread: 0, unreadMessages: 2 },
      'GET /messages': {
        conversations: [
          {
            _id: 'c1',
            booking: { _id: 'b1', property: { title: 'Lakeside flat' } },
            other: { name: 'Omar Owner' },
            lastText: 'Welcome!',
            lastAt: '2026-01-02',
            unread: 2,
          },
        ],
        pagination: { total: 1, page: 1, pages: 1 },
      },
    },
  });
  expect(await screen.findByRole('link', { name: 'Omar Owner' })).toHaveAttribute(
    'href',
    '/messages/b1'
  );
  expect(screen.getByRole('link', { name: 'Messages (2 unread)' })).toBeInTheDocument();
});
