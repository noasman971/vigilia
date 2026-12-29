import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { FONT_CREDITS } from '../../src/screens/settings/about.ts';
import { FONT_LICENSE_TEXT, FONT_LICENSE_TITLE } from '../../src/screens/settings/font-license.ts';

const FONTS = new URL('../../assets/fonts/', import.meta.url);
const files = readdirSync(FONTS);
const licenses = files.filter((file) => file.startsWith('OFL-'));

const joinWords = (text: string) => text.split(/\s+/).filter(Boolean).join(' ');

test.each(licenses)('le texte montré est celui de %s, en entier', (file) => {
  const license = readFileSync(new URL(file, FONTS), 'utf8');
  expect(license).toContain(FONT_LICENSE_TITLE);
  expect(joinWords(FONT_LICENSE_TEXT.join(' '))).toBe(joinWords(license.slice(license.indexOf('PREAMBLE'))));
});

test('chaque police venue d’ailleurs est livrée avec sa licence, qui dit le même avis que l’écran', () => {
  const texts = licenses.map((file) => joinWords(readFileSync(new URL(file, FONTS), 'utf8')));
  for (const { filePrefix, copyright, url } of FONT_CREDITS) {
    expect(
      files.some((file) => file.startsWith(filePrefix)),
      filePrefix,
    ).toBe(true);
    const own = texts.filter((text) => text.includes(url.replace('https://', '')));
    expect(own, filePrefix).toHaveLength(1);
    expect(own[0], filePrefix).toContain(copyright);
  }
  expect(licenses).toHaveLength(FONT_CREDITS.length);
});
