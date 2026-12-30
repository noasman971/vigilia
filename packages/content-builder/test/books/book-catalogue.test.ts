import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isPublishableRightsStatus } from '@vigilia/content-schema';
import { BOOKS, chooseBooks } from '../../src/books/book-catalogue.ts';
import { describeRequest } from '../../src/books/book-page.ts';
import { describeAddresses } from '../../src/books/wikisource-address.ts';
import { LIBRARY_SOURCES } from '../../src/library/library-sources.ts';
import { claimDocument } from '../../src/library/stored-sources.ts';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';
import { loadTextSources } from '../../src/text-sources.ts';

describe('catalogue des livres', () => {
  const sheets = loadTextSources(join(DEFAULT_CONTENT_PATHS.sourcesDirectory));

  it.each(BOOKS)('$id : une fiche, et aucun texte dans le dépôt', ({ source, digest }) => {
    const sheet = sheets.find(({ id }) => id === source);
    expect(sheet).toBeDefined();
    // Un livre aux droits incertains reste dans l'app d'essai : sa fiche dit ce qui manque.
    const isPublishable = sheet !== undefined && isPublishableRightsStatus(sheet.rightsStatus);
    expect(isPublishable || (sheet?.rightsStatus === 'a_clarifier' && sheet.toProve)).toBeTruthy();
    expect(LIBRARY_SOURCES.find(({ id }) => id === source)).toBeDefined();
    expect(LIBRARY_SOURCES.find(({ id }) => id === source)?.isVersioned).toBeUndefined();
    expect(digest).toMatch(/^[0-9a-f]{64}$/u);
  });

  it('nomme les livres à prendre, ou les prend tous', () => {
    expect(chooseBooks([])).toBe(BOOKS);
    expect(chooseBooks(['imitation']).map(({ id }) => id)).toEqual(['imitation']);
    expect(() => chooseBooks(['bateau'])).toThrow('Livre inconnu : bateau. Livres connus : imitation');
  });

  it('un livre a son nom, son dossier et son adresse à lui', () => {
    for (const names of [
      BOOKS.map(({ id }) => id),
      BOOKS.map(({ source }) => source),
      BOOKS.flatMap(({ pages }) => pages.map((page) => describeRequest(page).url)),
    ]) {
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('mène à la page de Wikisource et à son historique', () => {
    expect(describeAddresses('Le Bateau/Tome 1 (é)')).toEqual({
      url: 'https://fr.wikisource.org/wiki/Le_Bateau/Tome_1_(é)',
      histories: [
        {
          of: null,
          url: 'https://fr.wikisource.org/w/index.php?title=Le+Bateau%2FTome+1+%28%C3%A9%29&action=history',
        },
      ],
    });
  });

  it('un livre de plusieurs pages mène à leur table, et à l’historique de chacune', () => {
    expect(describeAddresses('Le Bateau', [{ title: 'Lettre une', page: 'Le Bateau/Une' }])).toEqual({
      url: 'https://fr.wikisource.org/wiki/Le_Bateau',
      histories: [
        {
          of: 'Lettre une',
          url: 'https://fr.wikisource.org/w/index.php?title=Le+Bateau%2FUne&action=history',
        },
      ],
    });
  });

  it('un livre compte pour un document dans la liste des sources, quel que soit son nombre de chapitres', () => {
    expect(claimDocument('book/bateau/1.1')).toBe('book/bateau');
    expect(claimDocument('book/bateau')).toBe('book/bateau');
  });
});
