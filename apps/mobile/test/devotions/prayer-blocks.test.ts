// Blocs d'une prière : son nom une seule fois, sa lettrine en tête ou nulle part. Textes factices.
import { createMemoryTextLookup } from '@vigilia/content-reader';
import { rawOf } from '@vigilia/text-markup';
import { expect, test } from 'vitest';
import { buildPrayerBlocks } from '../../src/devotions/prayer-blocks.ts';
import type { Prayer } from '../../src/devotions/prayer-catalogue.ts';
import { readPrayer } from '../../src/devotions/read-prayer.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';

const FILE = { domain: 'horas', file: 'Lorem' } as const;
const LONG =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore.';

const PRAYER: Prayer = {
  id: 'pater',
  title: 'Lorem ipsum',
  group: 'daily',
  parts: [{ ...FILE, section: 'Oratio' }],
};

function build(...lines: string[]) {
  const texts = createMemoryTextLookup([{ ...FILE, section: 'Oratio', text: lines.join('\n') }]);
  const read = rawOf(
    readPrayer(PRAYER, texts).flatMap(({ passages }) => passages.flatMap((one) => one.blocks)),
  );
  expect(read).toBe(lines.join('\n'));
  return buildPrayerBlocks(PRAYER, texts, DEFAULT_SETTINGS);
}
const kindsOf = (...lines: string[]) => build(...lines).map(({ kind }) => kind);

test('la ligne qui redit le nom de la prière ne se dessine pas, et reste dans le texte lu', () => {
  expect(kindsOf('# Lorem ipsum', 'Ant. Dolor sit.')).toEqual(['signed']);
});

test('un autre titre, ou le même plus loin, se dessine', () => {
  expect(kindsOf('# Dolor', 'Ant. Sit.')).toEqual(['heading', 'signed']);
  expect(kindsOf('Ant. Sit.', '!! Lorem ipsum')).toEqual(['signed', 'heading']);
});

test('la lettrine ouvre la prière, même après un titre ou une rubrique', () => {
  expect(kindsOf(LONG, LONG)).toEqual(['dropCap', 'text']);
  expect(kindsOf('! Dolor sit amet.', LONG)).toEqual(['rubric', 'dropCap']);
  expect(kindsOf('# Dolor', LONG)).toEqual(['heading', 'dropCap']);
});

test('un premier vers trop court : aucune lettrine, et le texte reste le même', () => {
  const blocks = build('Dolor sit amet.', LONG);
  expect(blocks.map(({ kind }) => kind)).toEqual(['text', 'text']);
  expect(blocks.map(({ spoken }) => spoken)).toEqual(['Dolor sit amet.', LONG]);
  expect(kindsOf('Ant. Dolor sit.', LONG)).toEqual(['signed', 'text']);
});
