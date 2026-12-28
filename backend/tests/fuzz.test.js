import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { translate } from '../i18n/index.js';
import { toAreaPattern } from '../utils/areas.js';
import { isImageReference } from '../utils/images.js';
import { countDays, rentFor, rentPeriods } from '../utils/rent.js';
import { toSearchRegex } from '../utils/request.js';

// Hundreds of made-up inputs for the code that reads what people type. The seed is fixed, so a run
// can be repeated.
fc.configureGlobal({ seed: 20261228, numRuns: 500 });
const DAY_MS = 24 * 60 * 60 * 1000;
const anyText = fc.oneof(
  fc.string({ unit: 'binary', maxLength: 120 }),
  fc.string({ unit: fc.constantFrom(...'.*+?^${}()|[]\\/ aধাn'), maxLength: 60 })
);

describe('searching with any text', () => {
  it('is a valid pattern that finds the text itself, and never a pattern of its own', () => {
    fc.assert(
      fc.property(anyText, (text) => {
        const query = text.trim();
        fc.pre(query.length > 0);
        const { $regex, $options } = toSearchRegex(query, 1000);
        expect(new RegExp($regex, $options).test(query)).toBe(true);
        expect(() => new RegExp(toAreaPattern(query), 'i')).not.toThrow();
        expect(new RegExp(toAreaPattern(query), 'i').test('\u0000')).toBe(query === '\u0000');
      })
    );
  });
});

describe('the rent of any stay', () => {
  it('has periods without gaps that add up to the total', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1500 }),
        fc.integer({ min: 0, max: 5_000_000 }),
        (days, monthlyRent) => {
          const startDate = new Date('2026-01-01T00:00:00Z');
          const endDate = new Date(startDate.getTime() + days * DAY_MS);
          const periods = rentPeriods({ startDate, endDate, monthlyRent });
          expect(periods[0].from).toEqual(startDate);
          expect(periods.at(-1).to).toEqual(endDate);
          periods.slice(1).forEach(({ from }, i) => expect(from).toEqual(periods[i].to));
          const sum = periods.reduce((total, { amount }) => total + amount, 0);
          expect(sum).toBeCloseTo(rentFor(monthlyRent, countDays(startDate, endDate)), -0.5);
        }
      )
    );
  });
});

describe('texts with any value in them', () => {
  it('show the value as it is', () => {
    fc.assert(
      fc.property(anyText, (name) => {
        expect(translate('en', 'Hello {name}, {name}', { name })).toBe(`Hello ${name}, ${name}`);
      })
    );
  });
});

describe('photo addresses', () => {
  it('are never a script or a plain address', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('javascript:', 'http://', 'data:text/html,', '//'),
        anyText,
        (start, rest) => {
          expect(isImageReference(start + rest)).toBe(false);
        }
      )
    );
  });
});
