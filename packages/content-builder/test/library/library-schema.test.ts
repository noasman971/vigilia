// Tables de la bibliothèque (content-schema/src/library-schema.ts), sur une base en mémoire. Ici et non dans
// content-schema : ce paquet n'a pas les types de Node.
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { LIBRARY_DATABASE_SCHEMA } from '@vigilia/content-schema';

let database: DatabaseSync;

beforeEach(() => {
  database = new DatabaseSync(':memory:');
  database.exec(`${LIBRARY_DATABASE_SCHEMA}
    INSERT INTO bibles VALUES ('tours', 1, 'Tours', 'Français', 'fr', 'vulgate', '', 'bible-tours', 'libre');
    INSERT INTO books VALUES ('gn', 1, 'Genèse', 'Genesis', 'law', 50);
    INSERT INTO verses VALUES ('tours', 'gn', 1, 1, 'verset 1', 0)`);
});
afterEach(() => database.close());

describe('une bibliothèque ne peut pas avoir', () => {
  test.each([
    ['deux fois le même verset', "INSERT INTO verses VALUES ('tours', 'gn', 1, 1, 'autre', 0)", /UNIQUE/],
    ['un verset sans texte', "INSERT INTO verses VALUES ('tours', 'gn', 1, 2, NULL, 0)", /NOT NULL/],
    ['un verset d’une Bible inconnue', "INSERT INTO verses VALUES ('x', 'gn', 1, 1, 'a', 0)", /FOREIGN KEY/],
    ['un verset d’un livre inconnu', "INSERT INTO verses VALUES ('tours', 'x', 1, 1, 'a', 0)", /FOREIGN KEY/],
    [
      'deux Bibles au même rang',
      "INSERT INTO bibles VALUES ('x', 1, 'X', '', 'fr', 'vulgate', '', 'x', 'libre')",
      /UNIQUE/,
    ],
    [
      'une Bible sans fiche',
      "INSERT INTO bibles VALUES ('x', 2, 'X', '', 'fr', 'vulgate', '', NULL, 'libre')",
      /NOT NULL/,
    ],
    [
      'une Bible sans statut',
      "INSERT INTO bibles VALUES ('x', 2, 'X', '', 'fr', 'vulgate', '', 'x', NULL)",
      /NOT NULL/,
    ],
    ['deux livres au même rang', "INSERT INTO books VALUES ('x', 1, 'X', 'X', 'law', 1)", /UNIQUE/],
  ])('%s', (_label, sql, message) => expect(() => database.exec(sql)).toThrow(message));
});

test('un chapitre se lit par la clé, sans parcourir toute la table : la page s’ouvre vite', () => {
  const plan = database
    .prepare(
      'EXPLAIN QUERY PLAN SELECT text FROM verses WHERE bible = ? AND book = ? AND chapter = ? ORDER BY verse',
    )
    .all('tours', 'gn', 1)
    .map(({ detail }) => String(detail));
  expect(plan).toEqual([expect.stringMatching(/^SEARCH verses USING PRIMARY KEY/)]);
});
