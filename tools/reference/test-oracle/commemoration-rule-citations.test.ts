// Mots de la [Rule] qui ôtent une mémoire (docs/office.md, 11.4) : chaque ligne du Perl de l'office qui les lit est
// citée au tableau, et rien d'autre. DO les cherche dans plusieurs règles (office, temporal, lendemain) : une lecture
// oubliée se perdrait sans bruit. Exige la copie de Divinum Officium (npm run test:oracle) ; Perl n'est pas lancé.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS, REPOSITORY_ROOT } from '@vigilia/content-builder';

const HOURS = join(DEFAULT_CONTENT_PATHS.divinumOfficiumCache, 'web', 'cgi-bin', 'horas');
if (!existsSync(HOURS)) {
  throw new Error(`Copie de Divinum Officium absente (${HOURS}) : lance « npm run contenu:sources ».`);
}

/** Fichiers de Perl que cite le tableau, sous leur abrégé. */
const FILES = { hc: 'horascommon.pl', or: 'specials/orationes.pl' } as const;

/** Lignes d'un fichier où une règle est confrontée à un motif, sans distinguer la casse. */
function findReads(file: string, word: RegExp): number[] {
  return readFileSync(join(HOURS, file), 'utf8')
    .split('\n')
    .flatMap((line, index) => {
      const pattern = /rule\}? [=!]~ \/([^/]*)\/i/iu.exec(line)?.[1];
      return pattern !== undefined && word.test(pattern) ? [index + 1] : [];
    });
}

/** Première ligne de chaque citation de la dernière cellule : « `or` 399, 661-666 ; `hc` 687 ». */
function readCitations(row: string): Record<string, number[]> {
  const cell = row.split('|').at(-2) ?? '';
  return Object.fromEntries(
    cell.split(';').map((part) => {
      const [, file = '', lines = ''] = /`(\w+)` (.*)/u.exec(part) ?? [];
      return [file, lines.split(',').map((range) => Number.parseInt(range, 10))];
    }),
  );
}

const DOCUMENT = readFileSync(join(REPOSITORY_ROOT, 'docs', 'office.md'), 'utf8');

describe('docs/office.md, 11.4 : lectures des mots qui ôtent une mémoire', () => {
  test.each([
    ['Omit … Commemoratio', /^omit/iu, { or: 1, hc: 2 }],
    ['no commemoratio', /^no(?: |\\s\+\(\\w\+\)\?\\s\*)commemoratio/iu, { or: 3, hc: 3 }],
    ['No Sunday commemoratio', /^No Sunday/iu, { hc: 1 }],
  ] as const)('« %s »', (name, word, counts) => {
    const row = DOCUMENT.split('\n').find((line) => line.startsWith(`| \`${name}\` |`)) ?? '';
    const reads = Object.fromEntries(
      Object.entries(FILES)
        .map(([key, file]) => [key, findReads(file, word)] as const)
        .filter(([, lines]) => lines.length > 0),
    );
    // Le motif de ce test ne s'est pas vidé.
    expect(Object.fromEntries(Object.entries(reads).map(([key, lines]) => [key, lines.length]))).toEqual(
      counts,
    );
    expect(readCitations(row)).toEqual(reads);
  });
});
