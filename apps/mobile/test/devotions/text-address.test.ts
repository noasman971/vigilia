// Adresse d'un texte : au caractère près, ou absent. Aucun texte prié ici.
import { createMemoryTextLookup } from '@vigilia/content-reader';
import { describe, expect, test } from 'vitest';
import { readTextAt, type TextAddress } from '../../src/devotions/text-address.ts';

const FILE = { domain: 'horas', file: 'Lorem' } as const;
const LINES = ['v. Lorem ipsum, ', '_', 'Dolor sit.', '$Amet'];
const texts = createMemoryTextLookup([
  { ...FILE, section: 'Fixa', text: LINES.join('\n') },
  { ...FILE, section: 'Mobilis', text: LINES.join('\n'), isDayDependent: true },
  { ...FILE, section: 'Vacua', text: ' \n' },
  { ...FILE, section: 'Sub conditione', text: 'Lorem.', variantCondition: 'rubrica 1960' },
  { ...FILE, section: 'Bis', text: 'Lorem.' },
  { ...FILE, section: 'Bis', text: 'Ipsum.', variantCondition: 'rubrica 1960' },
]);

const read = (section: string, excerpt?: TextAddress['excerpt']) =>
  readTextAt(texts, excerpt === undefined ? { ...FILE, section } : { ...FILE, section, excerpt });

describe('readTextAt', () => {
  test('rend la section entière, espaces compris', () => {
    expect(read('Fixa')).toBe(LINES.join('\n'));
  });

  test('rend un morceau, lignes comptées depuis 1', () => {
    expect(read('Fixa', { firstLine: 1, lineCount: 1 })).toBe('v. Lorem ipsum, ');
    expect(read('Fixa', { firstLine: 3, lineCount: 2 })).toBe('Dolor sit.\n$Amet');
  });

  test('une section qui dépend du jour ne se lit que par morceau', () => {
    expect(read('Mobilis')).toBeNull();
    expect(read('Mobilis', { firstLine: 3, lineCount: 1 })).toBe('Dolor sit.');
  });

  test.each([
    { firstLine: 4, lineCount: 2 },
    { firstLine: 5, lineCount: 1 },
    { firstLine: 0, lineCount: 1 },
    { firstLine: -1, lineCount: 1 },
    { firstLine: 1, lineCount: 0 },
  ])('un morceau hors de la section est absent : %o', (excerpt) => {
    expect(read('Fixa', excerpt)).toBeNull();
  });

  test.each(['Nihil', 'Vacua', 'Sub conditione', 'Bis'])('texte absent : [%s]', (section) => {
    expect(read(section)).toBeNull();
  });

  test('l’autre domaine a ses propres textes', () => {
    expect(readTextAt(texts, { domain: 'missa', file: 'Lorem', section: 'Fixa' })).toBeNull();
  });
});
