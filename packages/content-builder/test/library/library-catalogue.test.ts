// Catalogue des Bibles : une fiche de droits pour chacune, la mention que sa licence demande, et l'ordre des livres.
// Lit les fiches du dépôt, jamais un texte : ce contrôle passe donc aussi dans la CI, qui n'a pas les Bibles.
import { describe, expect, test } from 'vitest';
import { isPublishableRightsStatus } from '@vigilia/content-schema';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';
import { readTextSourceFiles } from '../../src/text-sources.ts';
import {
  CATALOGUE_BIBLES,
  DOCUMENT_SOURCE_IDS,
  assignSections,
  orderLikeVulgate,
} from '../../src/library/library-catalogue.ts';

const { sources, problems } = readTextSourceFiles(DEFAULT_CONTENT_PATHS.sourcesDirectory);
const findSource = (id: string) => sources.find((source) => source.id === id);

describe('fiches de content/sources', () => {
  test('toutes sont valides', () => expect(problems).toEqual([]));

  test.each(CATALOGUE_BIBLES.map(({ id, sourceId }) => [id, sourceId]))(
    'la Bible « %s » a la fiche « %s »',
    (_id, sourceId) => expect(findSource(sourceId)?.id).toBe(sourceId),
  );

  test.each(Object.entries(DOCUMENT_SOURCE_IDS))(
    'le document « %s » a la fiche « %s »',
    (_name, sourceId) => {
      expect(findSource(sourceId)?.id).toBe(sourceId);
    },
  );

  test('une Bible n’emprunte pas la fiche d’une autre', () => {
    const ids = [...CATALOGUE_BIBLES.map(({ sourceId }) => sourceId), ...Object.values(DOCUMENT_SOURCE_IDS)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('si la licence demande de nommer l’auteur, l’app a la mention à montrer', () => {
    const named = CATALOGUE_BIBLES.filter(({ sourceId }) => {
      const source = findSource(sourceId);
      return (
        source && isPublishableRightsStatus(source.rightsStatus) && /attribution|\bBY\b/i.test(source.license)
      );
    });
    expect(named.length).toBeGreaterThan(0);
    for (const { id, credit } of named) expect(credit, id).toContain('CC BY');
  });
});

describe('ordre et parties de la Bible', () => {
  const books = (ids: string) => ids.split(' ').map((id) => ({ id }));
  const listIds = (ordered: readonly { id: string }[]) => ordered.map(({ id }) => id).join(' ');

  test('les Maccabées se rangent juste avant saint Matthieu, sans qu’un livre se perde', () => {
    expect(listIds(orderLikeVulgate(books('gn est 1m 2m jb is ml mt mc ap')))).toBe(
      'gn est jb is ml 1m 2m mt mc ap',
    );
  });

  test.each(['gn 1m 2m', 'gn 1m mt', 'gn mt'])('« %s » : liste incomplète, refusée', (ids) => {
    expect(() => orderLikeVulgate(books(ids))).toThrow(/incomplète/);
  });

  test('chaque livre prend la partie ouverte avant lui', () => {
    const sections = assignSections(books('gn ex jos est jb ps is ml 1m 2m mt jn ac jude ap'));
    expect(sections.map(({ id, section }) => `${id} ${section}`)).toEqual([
      'gn law',
      'ex law',
      'jos history',
      'est history',
      'jb wisdom',
      'ps wisdom',
      'is prophets',
      'ml prophets',
      '1m history',
      '2m history',
      'mt gospels',
      'jn gospels',
      'ac acts-and-letters',
      'jude acts-and-letters',
      'ap revelation',
    ]);
  });

  test('un livre avant toute partie est refusé', () => {
    expect(() => assignSections(books('ex gn'))).toThrow('Livre « ex » sans partie de la Bible.');
  });
});
