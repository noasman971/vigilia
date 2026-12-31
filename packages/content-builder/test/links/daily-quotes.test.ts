// Une parole d'un Père par jour : des adresses et des empreintes, aucune phrase dans Git. Le livre d'ici est inventé.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, test } from 'vitest';
import { isPublishableRightsStatus } from '@vigilia/content-schema';
import { BOOKS } from '../../src/books/book-catalogue.ts';
import { checkLinkTables } from '../../src/links/check-link-tables.ts';
import {
  describeQuotes,
  digestQuote,
  placeDailyQuotes,
  readDailyQuotes,
  type DailyQuotes,
} from '../../src/links/daily-quotes.ts';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';
import { loadTextSources } from '../../src/text-sources.ts';
import { makeBook } from './link-fixtures.ts';

const LINE = 'Le vent se lève. ⟦Rame⟧ sans crainte. Le port est proche.';
const SHOWN = 'Rame sans crainte. Le port est proche.';
const START = 'Le vent se lève. '.length;
const books = new Map(makeBook('bateau', { '1.1': { lines: ['Début.', LINE] } }));
const quotes = {
  '02-29': ['bateau', '1.1', 1, START, START + SHOWN.length, digestQuote(SHOWN)],
} satisfies DailyQuotes;

describe('à la construction', () => {
  test('le passage se compte dans le texte montré, et seule son adresse entre dans la base', () => {
    const placed = placeDailyQuotes(quotes, books);
    expect(placed.document).toEqual({ '02-29': ['bateau', '1.1', 1, START, START + SHOWN.length] });
    expect(describeQuotes(placed)).toBe('Paroles des Pères : 1 jour.');
  });

  test.each([
    ['une virgule change', { lines: ['Début.', LINE.replace('Rame⟧ sans', 'Rame⟧, sans')] }],
    ['l’alinéa n’est plus là', { lines: ['Début.'] }],
    ['une phrase de Vigilia a pris sa place', { lines: ['Début.', { missing: LINE }] }],
    ['le chapitre n’est plus là', undefined],
  ])('%s : tout s’arrête, et le jour est dit', (_, chapter) => {
    const changed = new Map([...books, ['book/bateau/1.1', chapter] as const]);
    expect(() => placeDailyQuotes(quotes, changed)).toThrow('Parole du 02-29 : le passage a changé');
  });

  test('un livre qui n’est pas dans cette base laisse ses jours vides, et le compte rendu le nomme', () => {
    const placed = placeDailyQuotes(quotes, new Map());
    expect(placed).toEqual({ document: {}, missingBooks: ['bateau'] });
    expect(describeQuotes(placed)).toBe('Paroles des Pères : 0 jour ; livres absents : bateau.');
  });

  test('le contrôle des droits refuse une parole d’un livre qui n’est pas dans la base', () => {
    const database = new DatabaseSync(':memory:');
    database.exec('CREATE TABLE documents (name TEXT PRIMARY KEY, content TEXT)');
    const { document } = placeDailyQuotes(quotes, books);
    database.prepare('INSERT INTO documents VALUES (?, ?)').run('links/quotes', JSON.stringify(document));
    expect(checkLinkTables(database)).toEqual([
      "document « links/quotes » : renvoi vers « bateau », qui n'est pas dans cette base",
    ]);
    database.close();
  });
});

describe('la liste du dépôt', () => {
  const list = Object.entries(readDailyQuotes());

  test('366 jours, le 29 février compris, dans l’ordre de l’année', () => {
    const year = Array.from({ length: 366 }, (_, index) =>
      new Date(Date.UTC(2028, 0, 1 + index)).toISOString().slice(5, 10),
    );
    expect(list.map(([day]) => day)).toEqual(year);
  });

  test('pas plus d’une parole par chapitre, et jamais le même livre deux jours de suite', () => {
    expect(new Set(list.map(([, [book, chapter]]) => `${book}/${chapter}`)).size).toBe(366);
    const twice = list.filter(([, [book]], index) => list.at(index - 1)?.[1][0] === book);
    expect(twice).toEqual([]);
  });

  test('seulement des livres des Pères que l’app publique a le droit de montrer', () => {
    const sheets = loadTextSources(DEFAULT_CONTENT_PATHS.sourcesDirectory);
    const allowed = BOOKS.filter(({ source, about }) => {
      const sheet = sheets.find(({ id }) => id === source);
      return (
        about.father !== undefined && sheet !== undefined && isPublishableRightsStatus(sheet.rightsStatus)
      );
    }).map(({ id }) => id);
    const named = [...new Set(list.map(([, [book]]) => book))];
    expect(named.filter((book) => !allowed.includes(book))).toEqual([]);
    expect(named.length).toBe(allowed.length);
  });

  test('le fichier n’a que des adresses et des empreintes : aucun mot d’un livre', () => {
    const file = readFileSync(new URL('../../daily-quotes.json', import.meta.url), 'utf8');
    expect(file.replace(/[\s{}[\]",:]/gu, '')).toMatch(/^[a-z\d.-]+$/u);
  });
});
