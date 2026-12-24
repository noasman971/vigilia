import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { FONT_LICENSE_TEXT, FONT_LICENSE_TITLE } from '../../src/screens/settings/font-license.ts';

const joinWords = (text: string) => text.split(/\s+/).filter(Boolean).join(' ');

test.each(['OFL-cormorant.txt', 'OFL-eb-garamond.txt'])(
  'le texte montré est celui de %s, en entier',
  (file) => {
    const license = readFileSync(new URL(`../../assets/fonts/${file}`, import.meta.url), 'utf8');
    expect(license).toContain(FONT_LICENSE_TITLE);
    expect(joinWords(FONT_LICENSE_TEXT.join(' '))).toBe(
      joinWords(license.slice(license.indexOf('PREAMBLE'))),
    );
  },
);
