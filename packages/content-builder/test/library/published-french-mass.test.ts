// Le français de la messe que le dépôt publie : deux vieux livres, chacun sa part du document « mass/french ». Rien d'un missel édité.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { applyFrenchTypography } from '../../src/library/typography.ts';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';

type Printed = Readonly<Record<string, { readonly page: string; readonly text: string }>>;

/** Une source : « partie » → ses textes, par « partie|clé du bloc latin ». */
const readSource = (id: string): ReadonlyMap<string, Printed> => {
  const folder = join(DEFAULT_CONTENT_PATHS.versionedLibraryTexts, id);
  return new Map(
    readdirSync(folder).map((name) => {
      const file = JSON.parse(readFileSync(join(folder, name), 'utf8')) as {
        parts: { 'mass/french': Printed };
      };
      expect(Object.keys(file), name).toEqual(['parts']);
      expect(Object.keys(file.parts), name).toEqual(['mass/french']);
      return [name.replace(/\.json$/u, ''), file.parts['mass/french']];
    }),
  );
};
const listTexts = (source: ReadonlyMap<string, Printed>) =>
  [...source.values()].flatMap((list) => Object.entries(list));

const ordinary = readSource('messe-paroissien-1905');
const propers = readSource('messe-caloen-1882');

describe('français publié de la messe', () => {
  test.each([
    ['messe-paroissien-1905', ordinary, /^vue \d+$/u],
    ['messe-caloen-1882', propers, /^tome I{1,2}, vue \d+$/u],
  ] as const)('%s : un fichier par partie, une page par texte', (_, source, page) => {
    for (const [part, list] of source) {
      expect(Object.keys(list).length, part).toBeGreaterThan(0);
      for (const [key, printed] of Object.entries(list)) {
        expect(key.startsWith(`${part}|`), key).toBe(true);
        expect(Object.keys(printed), key).toEqual(['page', 'text']);
        expect(printed.page, key).toMatch(page);
      }
    }
  });

  test('aucune place n’a deux textes', () => {
    const keys = [...listTexts(ordinary), ...listTexts(propers)].map(([key]) => key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('des textes propres : ni marque, ni blanc en trop, ni fête laissée à nommer', () => {
    for (const [key, { text }] of [...listTexts(ordinary), ...listTexts(propers)]) {
      expect(text, key).not.toMatch(/[<>_"'*✠℣℟]|\p{Zs}{2}|(?<!\p{L})(?:undefined|null)(?!\p{L})/u);
      for (const line of text.split('\n')) {
        expect(line, key).not.toBe('');
        expect(applyFrenchTypography(line).trim(), key).toBe(line);
      }
    }
  });

  // Les deux livres mettent, en face de presque tout le canon, une prière pour les fidèles : ce n'en est pas la traduction.
  test('le canon : seulement ce que les livres traduisent vraiment', () => {
    const canon = [...listTexts(ordinary), ...listTexts(propers)].filter(([key]) => key.startsWith('canon|'));
    expect(canon.map(([, { text }]) => text.slice(0, 30)).sort()).toEqual([
      'Ainsi soit-il.',
      'Dans tous les siècles des sièc',
      'Mémoire des morts',
      'Mémoire des vivants',
      'Souvenez-vous aussi, Seigneur,',
      'et c’est par lui, avec lui et ',
    ]);
  });
});
