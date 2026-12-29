// D'une prière à ses parties : appels lus dans leur domaine, étoile d'une doxologie, texte absent. Textes factices.
import { createMemoryTextLookup, type TextLookup } from '@vigilia/content-reader';
import { rawOf, textOf } from '@vigilia/text-markup';
import { describe, expect, test } from 'vitest';
import type { Prayer } from '../../src/devotions/prayer-catalogue.ts';
import { readPrayer } from '../../src/devotions/read-prayer.ts';
import type { TextAddress } from '../../src/devotions/text-address.ts';
import { buildDisplayBlocks } from '../../src/prayer-text/display-blocks.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';

const OFFICE_PRAYERS = { domain: 'horas', file: 'Psalterium/Common/Prayers' } as const;
const MASS_PRAYERS = { domain: 'missa', file: 'Ordo/Prayers' } as const;
const FILE = { domain: 'horas', file: 'Lorem' } as const;

const HYMN = ['v. Lorem ipsum', 'Dolor sit', 'Amet.', '_', '* Sed do', 'Eiusmod', 'Tempor.'].join('\n');
const texts = createMemoryTextLookup([
  { ...OFFICE_PRAYERS, section: 'Conclusio', text: 'r. Magna, aliqua.\nR. Ut.' },
  { ...OFFICE_PRAYERS, section: 'Gloria', text: 'V. Enim, * minim.' },
  // Texte que la base peut avoir, mais dont l'office seul sait quand il se dit (lot D11).
  { ...OFFICE_PRAYERS, section: 'Gloria1', text: 'V. Enim.' },
  { ...MASS_PRAYERS, section: 'Conclusio', text: 'r. Magna aliqua.\nR. Ut.' },
  { ...MASS_PRAYERS, section: 'Gloria', text: 'V. Enim, minim.' },
  { ...FILE, section: 'Oratio', text: 'v. Lorem ipsum.\n$Conclusio' },
  { ...FILE, domain: 'missa', section: 'Oratio', text: 'v. Lorem ipsum.\n$Conclusio\n&Gloria' },
  { ...FILE, section: 'Psalmus', text: '* Dolor sit.\n&Gloria' },
  { ...FILE, section: 'Hymnus Vespera', text: HYMN },
  { ...FILE, section: 'Officium', text: 'Lorem.\n&psalm(150)\n&Gloria1\n$Nihil' },
]);

const makePrayer = (...[first, ...others]: [TextAddress, ...TextAddress[]]): Prayer => ({
  id: 'pater',
  title: 'Lorem',
  group: 'daily',
  parts: [first, ...others],
});

const readBlocks = (prayer: Prayer, lookup: TextLookup = texts) =>
  readPrayer(prayer, lookup).flatMap(({ passages }) => passages.flatMap(({ blocks }) => blocks));
const readShown = (...addresses: [TextAddress, ...TextAddress[]]) =>
  readBlocks(makePrayer(...addresses)).map((block) =>
    block.kind === 'missing' ? 'absent' : textOf(block).trim(),
  );

describe('readPrayer', () => {
  test('lit un appel dans le domaine du texte qui le porte', () => {
    expect(readShown({ ...FILE, section: 'Oratio' })).toEqual(['Lorem ipsum.', 'Magna, aliqua.', 'Ut.']);
    expect(readShown({ ...FILE, domain: 'missa', section: 'Oratio' })).toEqual([
      ...['Lorem ipsum.', 'Magna aliqua.', 'Ut.'],
      'Enim, minim.',
    ]);
  });

  test('ôte « * » en tête de la doxologie d’une hymne, sans perdre un caractère', () => {
    const blocks = readBlocks(makePrayer({ ...FILE, section: 'Hymnus Vespera' }));
    expect(blocks.map((block) => textOf(block))).toContain('Sed do');
    expect(blocks.map((block) => textOf(block)).join('')).not.toContain('*');
    expect(rawOf(blocks)).toBe(HYMN);
  });

  test('garde l’astérisque d’un verset, même en tête de ligne', () => {
    expect(readShown({ ...FILE, section: 'Psalmus' })).toEqual(['* Dolor sit.', 'Enim, * minim.']);
  });

  test('suit l’ordre des adresses, un passage pour chacune', () => {
    const prayer = makePrayer(
      { ...FILE, section: 'Hymnus Vespera', excerpt: { firstLine: 7, lineCount: 1 } },
      { ...OFFICE_PRAYERS, section: 'Conclusio' },
    );
    const [reading, ...others] = readPrayer(prayer, texts);
    expect(others).toEqual([]);
    expect(reading?.passages.map(({ blocks }) => blocks.map((block) => textOf(block)))).toEqual([
      ['Tempor.'],
      ['Magna, aliqua.', 'Ut.'],
    ]);
  });

  test('dit absent ce que la base n’a pas : une adresse, un appel de l’office, un appel inconnu', () => {
    expect(
      readShown(
        { ...OFFICE_PRAYERS, section: 'Conclusio' },
        { ...FILE, section: 'Nihil' },
        { ...FILE, section: 'Hymnus Vespera', excerpt: { firstLine: 7, lineCount: 2 } },
      ),
    ).toEqual(['Magna, aliqua.', 'Ut.', 'absent', 'absent']);
    expect(readShown({ ...FILE, section: 'Officium' })).toEqual(['Lorem.', 'absent', 'absent', 'absent']);
  });

  test('ses parties se dessinent telles quelles, texte absent compris', () => {
    const prayer = makePrayer({ ...FILE, section: 'Oratio' }, { ...FILE, section: 'Nihil' });
    const kinds = readPrayer(prayer, texts)
      .flatMap((part) => buildDisplayBlocks(part, DEFAULT_SETTINGS))
      .map(({ kind }) => kind);
    expect(kinds).toEqual(['text', 'text', 'signed', 'missing']);
  });
});
