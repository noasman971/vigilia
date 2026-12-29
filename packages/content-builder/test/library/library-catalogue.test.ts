// Catalogue des Bibles : une fiche de droits pour chacune, la mention que sa licence demande, et l'ordre des livres.
// Lit les fiches du dépôt, jamais un texte : ce contrôle passe donc aussi dans la CI, qui n'a pas les Bibles.
import { describe, expect, test } from 'vitest';
import { isPublishableRightsStatus } from '@vigilia/content-schema';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';
import { readTextSourceFiles } from '../../src/text-sources.ts';
import { CATALOGUE_BIBLES, ROSARY_SOURCE_ID } from '../../src/library/library-catalogue.ts';
import { readBibleBooks } from '../../src/library/library-files.ts';
import { LIBRARY_SOURCES } from '../../src/library/library-sources.ts';

const { sources, problems } = readTextSourceFiles(DEFAULT_CONTENT_PATHS.sourcesDirectory);
const findSource = (id: string) => sources.find((source) => source.id === id);

describe('fiches de content/sources', () => {
  test('toutes sont valides', () => expect(problems).toEqual([]));

  test.each(CATALOGUE_BIBLES.map(({ id, sourceId }) => [id, sourceId]))(
    'la Bible « %s » a la fiche « %s »',
    (_id, sourceId) => expect(findSource(sourceId)?.id).toBe(sourceId),
  );

  test('ses documents du chapelet ont leur fiche', () => {
    expect(findSource(ROSARY_SOURCE_ID)?.id).toBe(ROSARY_SOURCE_ID);
  });

  test('une Bible n’emprunte pas la fiche d’une autre, ni son nom ni son rang', () => {
    const count = CATALOGUE_BIBLES.length;
    expect(new Set(CATALOGUE_BIBLES.map(({ sourceId }) => sourceId)).size).toBe(count);
    expect(new Set(CATALOGUE_BIBLES.map(({ name }) => name)).size).toBe(count);
    expect(new Set(CATALOGUE_BIBLES.map(({ position }) => position)).size).toBe(count);
  });

  test('la Néo-Crampon ne se confond pas avec la Crampon de 1894, déjà nommée « Bible Crampon »', () => {
    expect(CATALOGUE_BIBLES.map(({ name }) => name)).toContain('Néo-Crampon');
    expect(CATALOGUE_BIBLES.map(({ name }) => name)).not.toContain('Bible Crampon');
  });

  test('aucun statut décidé par un collaborateur : les textes sans preuve restent hors de la publique', () => {
    const closed = sources.filter(({ rightsStatus }) => !isPublishableRightsStatus(rightsStatus));
    const ids = closed.map(({ id }) => id);
    expect(ids).toEqual(
      expect.arrayContaining([
        ...['bible-tours', 'bible-vulgate', 'lectio'],
        ...['messe-barroux', 'chapelet-documents', 'prieres', 'saints', 'examen'],
      ]),
    );
  });

  // Scriptura demande d'être cité, avec la source de l'édition : dans « Sources et licences », et sur un verset partagé.
  test.each(['bible-fillion', 'bible-crampon-1894'])(
    '« %s » se publie en citant Scriptura et l’édition',
    (id) => {
      const sheet = findSource(id);
      expect(isPublishableRightsStatus(sheet?.rightsStatus ?? 'a_clarifier')).toBe(true);
      expect(sheet?.edition).toMatch(
        /^Texte : La Sainte Bible, .*Édition numérique : Scriptura, scriptura\.fsspx\.org/,
      );
      expect(sheet?.proof).toContain('https://scriptura.fsspx.org/fr/mentions-legales');
      expect(LIBRARY_SOURCES.find((source) => source.id === id)?.credit).toMatch(/\d{4}-\d{4}, .*Scriptura/);
    },
  );

  test('une fiche sans droit de publication dit ce qui reste à faire', () => {
    const library = new Set(LIBRARY_SOURCES.map(({ id }) => id));
    const silent = sources.filter(
      ({ id, rightsStatus, toProve }) =>
        library.has(id) && !isPublishableRightsStatus(rightsStatus) && toProve === undefined,
    );
    expect(silent.map(({ id }) => id)).toEqual([]);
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
  const books = readBibleBooks();
  const ids = books.map(({ id }) => id);

  test('73 livres, sans doublon', () => {
    expect([ids.length, new Set(ids).size]).toEqual([73, 73]);
  });

  test('ordre de la Vulgate : les Maccabées juste avant saint Matthieu, parmi les livres historiques', () => {
    expect(ids.slice(ids.indexOf('ml'), ids.indexOf('mc') + 1)).toEqual(['ml', '1m', '2m', 'mt', 'mc']);
    expect(books.filter(({ id }) => ['1m', '2m'].includes(id)).map(({ section }) => section)).toEqual([
      'history',
      'history',
    ]);
  });

  test('chaque partie commence par le livre attendu', () => {
    const first = new Map<string, string>();
    for (const { id, section } of books) if (!first.has(section)) first.set(section, id);
    expect(Object.fromEntries(first)).toEqual({
      law: 'gn',
      history: 'jos',
      wisdom: 'jb',
      prophets: 'is',
      gospels: 'mt',
      'acts-and-letters': 'ac',
      revelation: 'ap',
    });
  });
});
