// Le français de la messe que le dépôt publie : trois vieux livres, chacun sa part du document « mass/french ». Rien d'un missel édité.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { applyFrenchTypography } from '../../src/library/typography.ts';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';

type Piece = readonly [letters: number, text: string | null];
/** Un texte d'un trait, ou en morceaux quand le livre n'a pas tous les mots du latin. */
type PrintedText = { readonly page: string } & (
  { readonly text: string } | { readonly pieces: readonly Piece[] }
);
type Printed = Readonly<Record<string, PrintedText>>;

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

const readText = (printed: PrintedText): string =>
  'text' in printed ? printed.text : printed.pieces.flatMap(([, text]) => text ?? []).join('\n');

const ordinary = readSource('messe-paroissien-1905');
const canon = readSource('messe-paroissien-1913');
const propers = readSource('messe-caloen-1882');
const all = [ordinary, canon, propers].flatMap(listTexts);

describe('français publié de la messe', () => {
  test.each([
    ['messe-paroissien-1905', ordinary, /^vue \d+$/u],
    ['messe-paroissien-1913', canon, /^vue 1(?:1[6-9]|2[0-3])$/u],
    ['messe-caloen-1882', propers, /^tome I{1,2}, vue \d+$/u],
  ] as const)('%s : un fichier par partie, une page par texte', (_, source, page) => {
    for (const [part, list] of source) {
      expect(Object.keys(list).length, part).toBeGreaterThan(0);
      for (const [key, printed] of Object.entries(list)) {
        expect(key.startsWith(`${part}|`), key).toBe(true);
        expect(Object.keys(printed), key).toEqual(['page', 'text' in printed ? 'text' : 'pieces']);
        expect(printed.page, key).toMatch(page);
      }
    }
  });

  test('aucune place n’a deux textes', () => {
    const keys = all.map(([key]) => key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('des textes propres : ni marque, ni blanc en trop, ni fête laissée à nommer', () => {
    for (const [key, printed] of all) {
      const text = readText(printed);
      expect(text, key).not.toMatch(/[<>_"'*✠℣℟]|\p{Zs}{2}|(?<!\p{L})(?:undefined|null)(?!\p{L})/u);
      for (const line of text.split('\n')) {
        expect(line, key).not.toBe('');
        expect(applyFrenchTypography(line).trim(), key).toBe(line);
      }
    }
  });

  // Les deux autres livres mettent, en face du canon, une prière pour les fidèles : ce n'en est pas la traduction.
  test('le canon vient d’un seul livre, sauf ses deux titres', () => {
    const others = [...listTexts(ordinary), ...listTexts(propers)].filter(([key]) =>
      key.startsWith('canon|'),
    );
    expect(others.map(([, printed]) => readText(printed)).sort()).toEqual([
      'Mémoire des morts',
      'Mémoire des vivants',
    ]);
    expect([...canon].map(([part, list]) => [part, Object.keys(list).length])).toEqual([
      ['canon', 19],
      ['prelude', 14],
    ]);
  });

  test('un seul texte s’interrompt : au canon, les mots de 1962 sur saint Joseph restent en latin', () => {
    const cut = all.flatMap(([key, printed]) =>
      'pieces' in printed ? [[key, printed.pieces] as const] : [],
    );
    expect(cut).toHaveLength(1);
    const [key, pieces] = cut[0]!;
    const latin = key.replace(/^canon\|/u, '');
    // La clé est le latin en lettres seules : les morceaux la couvrent en entier, et le trou tombe sur ces mots-là.
    expect(pieces.reduce((total, [letters]) => total + letters, 0)).toBe(latin.length);
    expect(pieces.map(([, text]) => text !== null)).toEqual([true, false, true]);
    const [start, gap] = pieces.map(([letters]) => letters) as [number, number];
    expect(latin.slice(start, start + gap)).toBe('sedetbeatiiosepheiusdemvirginissponsi');
    expect(readText({ page: '', pieces })).not.toMatch(/Joseph/u);
  });
});
