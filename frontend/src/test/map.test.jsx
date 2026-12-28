import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openApp, owner, property } from './render';

const place = { latitude: 23.75, longitude: 90.37 };
const list = (...properties) => ({
  properties,
  pagination: { total: properties.length, page: 1, pages: 1 },
});

// There is no layout here, and a map without a size shows no markers
beforeEach(() => {
  for (const side of ['clientWidth', 'clientHeight']) {
    vi.spyOn(HTMLElement.prototype, side, 'get').mockReturnValue(600);
  }
});
afterEach(() => vi.restoreAllMocks());

describe('the map', () => {
  it('shows what the search finds, and opens a home', async () => {
    const home = property({ ...place, title: '<img src=x>' });
    const { sent } = openApp('/properties?type=Shop', {
      replies: {
        'GET /properties': list(home),
        'GET /properties/map': { properties: [home], total: 1 },
        'GET /properties/p1': { property: home },
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Show the map' }));
    const marker = await screen.findByTitle('<img src=x>');
    expect(marker).toHaveTextContent('৳30,000');
    expect(sent('GET /properties/map')[0].query).toEqual({ type: 'Shop' });

    fireEvent.click(marker, { clientX: 300, clientY: 300 });
    const link = await waitFor(() => {
      const found = document.querySelector('a.map-card');
      expect(found).not.toBeNull();
      return found;
    });
    // A title is text, never markup
    expect(link.querySelector('img[src="x"]')).toBeNull();
    await userEvent.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: '<img src=x>' })).toBeVisible();
  });

  it('places a pin when listing a home', async () => {
    openApp('/properties/new', { user: owner });
    const map = await screen.findByRole('region', { name: 'Map to choose the place' });
    expect(screen.getByLabelText('Latitude')).toHaveValue(null);
    await waitFor(() => expect(map).toHaveAttribute('aria-busy', 'false'));
    await act(async () => {}); // lets the map start listening
    fireEvent.click(map, { clientX: 300, clientY: 300 });
    await waitFor(() => expect(screen.getByLabelText('Latitude')).not.toHaveValue(null));
    expect(await screen.findByTitle('The property')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove the pin' }));
    expect(screen.getByLabelText('Longitude')).toHaveValue(null);
    expect(screen.queryByTitle('The property')).not.toBeInTheDocument();
  });
});
