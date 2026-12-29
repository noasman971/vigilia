import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isPublishableRightsStatus } from '@vigilia/content-schema';
import { BOOKS } from '../../src/books/book-catalogue.ts';
import { LIBRARY_SOURCES } from '../../src/library/library-sources.ts';
import { claimDocument } from '../../src/library/stored-sources.ts';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';
import { loadTextSources } from '../../src/text-sources.ts';

describe('catalogue des livres', () => {
  const sheets = loadTextSources(join(DEFAULT_CONTENT_PATHS.sourcesDirectory));

  it.each(BOOKS)('$id : une fiche publiable, et aucun texte dans le dépôt', ({ source, digest }) => {
    const sheet = sheets.find(({ id }) => id === source);
    expect(sheet && isPublishableRightsStatus(sheet.rightsStatus)).toBe(true);
    expect(LIBRARY_SOURCES.find(({ id }) => id === source)).toBeDefined();
    expect(LIBRARY_SOURCES.find(({ id }) => id === source)?.isVersioned).toBeUndefined();
    expect(digest).toMatch(/^[0-9a-f]{64}$/u);
  });

  it('un livre compte pour un document dans la liste des sources, quel que soit son nombre de chapitres', () => {
    expect(claimDocument('book/bateau/1.1')).toBe('book/bateau');
    expect(claimDocument('book/bateau')).toBe('book/bateau');
  });
});
