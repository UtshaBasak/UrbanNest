import { describe, expect, it } from 'vitest';
import { estimateTotal, findClash, isBookable, toDateInput } from './booking';
import { formatAgo, formatTaka, plural } from './format';
import { PLACEHOLDER, imageSrc } from './image';
import { passwordProblem } from './password';

describe('booking sums', () => {
  it('charges a month for every 30 days, and nothing for an empty stay', () => {
    expect(estimateTotal(30000, '2030-01-01', '2030-02-15')).toEqual({ days: 45, total: 45000 });
    expect(estimateTotal(30000, '2030-01-01', '2030-01-01')).toBeNull();
  });

  it('finds an overlap, but lets a stay begin on the day another ends', () => {
    const taken = [{ startDate: '2030-03-01', endDate: '2030-04-01' }];
    expect(findClash(taken, '2030-03-20', '2030-05-01')).toBe(taken[0]);
    expect(findClash(taken, '2030-04-01', '2030-05-01')).toBeUndefined();
  });

  it('takes requests for a home that is booked today, not for one off the market', () => {
    expect(isBookable({ availabilityStatus: 'Booked' })).toBe(true);
    expect(isBookable({ availabilityStatus: 'Under Construction' })).toBe(false);
  });

  it("writes a date in the visitor's own time zone", () => {
    expect(toDateInput(new Date(2030, 0, 5, 23, 30))).toBe('2030-01-05');
  });
});

describe('text', () => {
  it('groups Taka the way Bangladesh does', () => {
    expect(formatTaka(1234567)).toBe('৳12,34,567');
  });

  it('counts and tells the time in words', () => {
    expect([plural(1, 'day'), plural(2, 'day')]).toEqual(['1 day', '2 days']);
    const now = Date.parse('2030-01-10T12:00:00Z');
    expect(formatAgo('2030-01-10T11:59:50Z', now)).toBe('just now');
    expect(formatAgo('2030-01-10T10:00:00Z', now)).toBe('2 hours ago');
    expect(formatAgo('2030-01-09T10:00:00Z', now)).toBe('yesterday');
  });

  it('explains a weak password', () => {
    expect(passwordProblem('short1')).not.toBe('');
    expect(passwordProblem('onlyletters')).not.toBe('');
    expect(passwordProblem('letters4me')).toBe('');
  });
});

describe('photo addresses', () => {
  it('ask Cloudinary for the size that is shown', () => {
    const upload = 'https://res.cloudinary.com/nest/image/upload/';
    expect(imageSrc(`${upload}v1/urbannest/a.jpg`, 200)).toBe(
      `${upload}f_auto,q_auto,c_limit,w_200/v1/urbannest/a.jpg`
    );
  });

  it('fall back to a neutral picture', () => {
    expect(imageSrc('')).toBe(PLACEHOLDER);
    expect(imageSrc('/api/properties/1/images/0?v=2')).toBe('/api/properties/1/images/0?v=2');
    expect(imageSrc('https://images.example/a.jpg')).toBe('https://images.example/a.jpg');
  });
});
