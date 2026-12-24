// Feuille « Parties » : une seule ligne en cours, le propre distingué, les parties omises dites.
import { describe, expect, test } from 'vitest';
import type { ReadingMark } from '../../src/reading/reading-types.ts';
import { listPartsRows, type ListedPart } from '../../src/sheets/parts-list.ts';

const PARTS: readonly ListedPart[] = [
  { id: 'introit', title: 'Introït', nature: 'proper', isOmitted: false },
  { id: 'gloria', title: 'Gloria', nature: 'ordinary', isOmitted: true },
  { id: 'offertory', title: 'Offertoire', nature: 'mixed', isOmitted: false },
  { id: 'canon', title: 'Canon', nature: 'mixed', isOmitted: false },
  { id: 'conclusion', title: 'Conclusion', nature: 'ordinary', isOmitted: false },
];
const MARKS: readonly ReadingMark[] = [
  { id: 'introit', title: 'Introït', titleLanguage: 'fr', parentId: null },
  { id: 'offertory', title: 'Offertoire', titleLanguage: 'fr', parentId: null },
  { id: 'canon', title: 'Canon', titleLanguage: 'fr', parentId: null },
  { id: 'canon-3', title: 'Communicantes', titleLanguage: 'la', parentId: 'canon' },
  { id: 'conclusion', title: 'Conclusion', titleLanguage: 'fr', parentId: null },
];

const list = (currentMarkId: string | null) => listPartsRows(PARTS, MARKS, currentMarkId, 'pas aujourd’hui');

describe('listPartsRows', () => {
  test('suit la page, les lieux sous leur partie', () => {
    expect(list('introit').map(({ title, words }) => `${title} : ${words}`)).toEqual([
      'Introït : propre · ici',
      'Gloria : pas aujourd’hui',
      'Offertoire : propre',
      'Canon : propre en partie',
      'Communicantes : ',
      'Conclusion : ',
    ]);
  });

  test('dans un lieu, sa partie n’est pas marquée', () => {
    const current = list('canon-3').filter(({ isCurrent }) => isCurrent);
    expect(current).toEqual([
      expect.objectContaining({ id: 'canon-3', titleLanguage: 'la', isInsidePart: true, words: 'ici' }),
    ]);
  });

  test('rien en cours tant que la page ne le dit pas', () => {
    expect(list(null).some(({ isCurrent }) => isCurrent)).toBe(false);
  });
});
