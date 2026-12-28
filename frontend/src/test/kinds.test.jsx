import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { formatSize, toSquareFeet } from '../utils/kinds';
import { openApp, owner, property } from './render';

const land = property({
  type: 'Land',
  title: 'Roadside plot',
  size: 3600,
  bedrooms: 0,
  bathrooms: 0,
  amenities: [],
});

describe('sizes', () => {
  it('are in katha for land and in square feet for the rest', () => {
    expect(formatSize(1650, 'Shop')).toBe('1,650 sq ft');
    expect(formatSize(3600, 'Land')).toBe('5 katha');
    expect(toSquareFeet(10, 'decimal')).toBe(4356);
  });
});

describe('the listing form', () => {
  it('asks for what fits the type', async () => {
    openApp('/properties/new', { user: owner });
    const type = await screen.findByLabelText('What do you have to let?');
    expect(screen.getByLabelText('Bedrooms')).toBeInTheDocument();
    await userEvent.selectOptions(type, 'Shop');
    expect(screen.queryByLabelText('Bedrooms')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Bathrooms')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'On the main road' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Pets allowed' })).not.toBeInTheDocument();
    await userEvent.selectOptions(type, 'Land');
    expect(screen.queryByLabelText('Bathrooms')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Measured in')).toHaveValue('katha');
  });

  it('shows land in katha and stores it in square feet', async () => {
    const { sent } = openApp('/properties/p1/edit', {
      user: owner,
      replies: {
        'GET /properties/p1': { property: land },
        'PUT /properties/p1': { property: land },
      },
    });
    const size = await screen.findByLabelText('Size');
    expect(size).toHaveValue(5);
    await userEvent.clear(size);
    await userEvent.type(size, '10');
    await userEvent.selectOptions(screen.getByLabelText('Measured in'), 'decimal');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(sent('PUT /properties/p1')).toHaveLength(1));
    const { data } = sent('PUT /properties/p1')[0];
    expect(data).toMatchObject({ size: 4356, bedrooms: 0, bathrooms: 0, type: 'Land' });
    expect(data).not.toHaveProperty('landUnit');
  });
});
