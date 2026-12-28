import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import bn from '../i18n/bn';
import { loadLanguage, t } from '../i18n';
import { FEATURES } from '../utils/kinds';
import { AVAILABILITY, PROPERTY_TYPES } from '../utils/options';

const SRC = path.resolve(import.meta.dirname, '..');
const TEXT = /\b(?:t|rich)\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/gs;
const COUNTED = /\bplural\([^,]+,\s*'([^']+)'/g;

// Every text the code passes to t(), rich() and plural()
const used = () => {
  const found = new Set([...PROPERTY_TYPES, ...AVAILABILITY, ...Object.values(FEATURES).flat()]);
  for (const file of fs.readdirSync(SRC, { recursive: true })) {
    if (!/\.jsx?$/.test(file) || /^(test|i18n)\b/.test(file) || /\.test\./.test(file)) continue;
    const code = fs.readFileSync(path.join(SRC, file), 'utf8');
    for (const [, , text] of code.matchAll(TEXT)) found.add(text.replace(/\\(['"])/g, '$1'));
    for (const [, word] of code.matchAll(COUNTED)) found.add(word);
  }
  return found;
};
const marks = (text) => (text.match(/\{\w+\}|<\/?\w+>/g) || []).sort();

describe('the Bangla dictionary', () => {
  it('has every text on the site', () => {
    expect([...used()].filter((text) => !(text in bn))).toEqual([]);
  });

  it('keeps the same placeholders and links', () => {
    const counted = ['day', 'listing', 'owner', 'review', 'star', 'rental'];
    const broken = Object.entries(bn).filter(
      ([english, bangla]) =>
        !counted.includes(english) && marks(english).join() !== marks(bangla).join()
    );
    expect(broken).toEqual([]);
    for (const word of counted) expect(bn[word]).toContain('{count}');
  });
});

describe('t()', () => {
  afterEach(() => loadLanguage('en'));

  it('fills in names and numbers, and follows the language', async () => {
    expect(t('Page {page} of {pages}', { page: 2, pages: 12 })).toBe('Page 2 of 12');
    await loadLanguage('bn');
    expect(document.documentElement.lang).toBe('bn');
    expect(t('Page {page} of {pages}', { page: 2, pages: 12 })).toBe('১২ পাতার মধ্যে ২');
    expect(t('Not in the dictionary')).toBe('Not in the dictionary');
  });

  it('does not read a value as a pattern', () => {
    expect(t('Rate {name}', { name: '$& {name}' })).toBe('Rate $& {name}');
  });
});
