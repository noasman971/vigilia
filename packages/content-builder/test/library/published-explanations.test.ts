// Les explications de la messe que le dépôt publie : celles de Dom Guéranger, et rien d'autre. Ni français du missel, ni geste, ni
// consigne : ces textes-là ont un éditeur, et restent hors du dépôt.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';

type Aid = readonly [note: number, massForm: string];
type Documents = {
  readonly 'mass/words': {
    readonly french: Record<string, unknown>;
    readonly aids: Record<string, readonly (readonly [letters: number, aids: readonly Aid[]])[]>;
  };
  readonly 'mass/notes': { readonly notes: readonly { readonly kind: string; readonly text: string }[] };
};

const FOLDER = join(DEFAULT_CONTENT_PATHS.versionedLibraryTexts, 'messe-gueranger');
const file = JSON.parse(readFileSync(join(FOLDER, 'messe.json'), 'utf8')) as { documents: Documents };
const { 'mass/words': words, 'mass/notes': notes } = file.documents;
const texts = notes.notes.map(({ text }) => text);

describe('explications publiées de la messe', () => {
  test('un seul fichier, deux documents, aucun français du missel', () => {
    expect(readdirSync(FOLDER)).toEqual(['messe.json']);
    expect(Object.keys(file)).toEqual(['documents']);
    expect(Object.keys(file.documents).sort()).toEqual(['mass/notes', 'mass/words']);
    expect(Object.keys(words).sort()).toEqual(['aids', 'french']);
    expect(words.french).toEqual({});
  });

  test('des explications seulement, chacune une fois', () => {
    expect([...new Set(notes.notes.map(({ kind }) => kind))]).toEqual(['n']);
    expect(new Set(texts).size).toBe(73);
    expect(texts).toHaveLength(73);
  });

  test('des phrases entières, dans la graphie du livre', () => {
    for (const text of texts) {
      expect(text, text).toMatch(/^\p{Lu}.*[.:!]$/u);
      expect(text.replace(/<\/?i>/gu, ''), text).not.toMatch(/[<>_'"\n]| {2}/u);
      expect(text.split('<i>').length, text).toBe(text.split('</i>').length);
    }
    // En 1911, le livre n'accentue pas ces capitales.
    expect(texts.join(' ')).not.toMatch(/Église|Évangile|Épître/u);
    expect(texts.join(' ')).toMatch(/l’Eglise.*l’Epître.*l’Evangile/u);
  });

  test('chaque place mène à une explication, et chaque explication a sa place', () => {
    const placed = Object.values(words.aids).flatMap((pieces) => pieces.flatMap(([, aids]) => aids));
    const numbers = [...new Set(placed.map(([note]) => note))].sort((a, b) => a - b);
    expect(numbers).toEqual(texts.map((_, index) => index));
    // Messe chantée seulement : l'encens, le diacre, le baiser de paix.
    const sung = new Set(placed.filter(([, massForm]) => massForm === 'c').map(([note]) => texts[note]));
    expect(sung.size).toBe(4);
    for (const text of sung) expect(text).toMatch(/Messe (?:est )?solennelle/u);
    expect(placed.every(([, massForm]) => massForm === '' || massForm === 'c')).toBe(true);
  });
});
