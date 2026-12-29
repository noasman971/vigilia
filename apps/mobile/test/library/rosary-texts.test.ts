// Document « rosary » : rendu tel quel, ou refusé en entier. Un chapelet avec un trou ferait croire à un texte complet.
import { describe, expect, test } from 'vitest';
import { FieldError } from '../../src/library/read-fields.ts';
import { parseRosaryTexts } from '../../src/library/rosary-texts.ts';
import { makeRosaryTexts } from './library-database.ts';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Path = readonly (string | number)[];

const copyDocument = () => JSON.parse(JSON.stringify(makeRosaryTexts())) as Json;

/** Places de tous les champs du document, des objets aux textes. */
function listPaths(value: Json, path: Path = []): Path[] {
  if (value === null || typeof value !== 'object') return [path];
  const entries: [string | number, Json][] = Array.isArray(value)
    ? value.map((item, rank) => [rank, item])
    : Object.entries(value);
  return [path, ...entries.flatMap(([key, item]) => listPaths(item, [...path, key]))];
}

/** Remplace le champ de cette place, ou l'ôte. */
function alterAt(
  path: Path,
  change: (parent: Record<string | number, Json>, key: string | number) => void,
): string {
  const document = copyDocument();
  const parent = path
    .slice(0, -1)
    .reduce<Json>((value, key) => (value as Record<string | number, Json>)[key] ?? null, document);
  const key = path.at(-1);
  if (key === undefined) throw new Error('Le document entier n’a pas de parent.');
  change(parent as Record<string | number, Json>, key);
  return JSON.stringify(document);
}

const PATHS = listPaths(copyDocument()).filter((path) => path.length > 0);
/** Champs nommés : une ligne d'une liste peut manquer sans que rien ne le dise, un champ jamais. */
const FIELDS = PATHS.filter((path) => typeof path.at(-1) === 'string');

test('document entier : rien ne change', () => {
  const texts = makeRosaryTexts();
  expect(parseRosaryTexts(JSON.stringify(texts))).toEqual(texts);
});

describe('document abîmé, refusé où qu’il le soit', () => {
  test('un champ ôté', () => {
    expect(FIELDS.length).toBeGreaterThan(200);
    for (const path of FIELDS) {
      const json = alterAt(path, (parent, key) => delete parent[key]);
      expect(() => parseRosaryTexts(json), path.join('.')).toThrow(FieldError);
    }
  });

  test.each<[string, Json]>([
    ['un nombre', 12],
    ['rien', null],
    ['un objet vide', {}],
  ])('%s à la place d’un champ', (_label, value) => {
    for (const path of PATHS) {
      const json = alterAt(path, (parent, key) => (parent[key] = value));
      expect(() => parseRosaryTexts(json), path.join('.')).toThrow(FieldError);
    }
  });

  test('un texte ou une liste vides, qui feraient un trou à l’écran', () => {
    const document = copyDocument();
    for (const path of PATHS) {
      const value = path.reduce<Json>(
        (item, key) => (item as Record<string | number, Json>)[key] ?? null,
        document,
      );
      if (typeof value !== 'string' && !Array.isArray(value)) continue;
      const json = alterAt(path, (parent, key) => (parent[key] = Array.isArray(value) ? [] : ''));
      expect(() => parseRosaryTexts(json), path.join('.')).toThrow(FieldError);
    }
  });

  test.each(['joyful', 'sorrowful', 'glorious', 'luminous'])(
    'quatre ou six mystères au lieu de cinq (%s)',
    (series) => {
      const four = alterAt(['mysteries', series], (parent, key) => (parent[key] as Json[]).pop());
      const six = alterAt(['mysteries', series], (parent, key) => {
        const mysteries = parent[key] as Json[];
        mysteries.push(mysteries[0] ?? null);
      });
      for (const json of [four, six]) {
        expect(() => parseRosaryTexts(json)).toThrow(`mysteries.${series} : cinq mystères attendu.`);
      }
    },
  );
});

test('le refus dit la place du champ, jamais ce qu’il contient', () => {
  const json = alterAt(['mysteries', 'glorious', 2, 'offering'], (parent, key) => (parent[key] = ['secret']));
  expect(() => parseRosaryTexts(json)).toThrow('mysteries.glorious[2].offering : texte attendu.');
});
