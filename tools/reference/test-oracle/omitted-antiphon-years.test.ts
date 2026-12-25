// Antiennes du Magníficat d'avant le Carême que DO reprend un autre soir (`getseant`), et que le moteur ne porte pas
// (ADR 0010, sections 2 et 10, point 16) : années où la table de 1960 en a une. Les documents qui posent la question au
// propriétaire disent ces années. Exige Perl et la copie de Divinum Officium (npm run test:oracle).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { REPOSITORY_ROOT } from '@vigilia/content-builder';
import { COPY, ORACLE_TIMEOUT_MS, requirePerl } from './support/oracle-process.ts';

/** Années lues, bornes comprises : celles que disent les documents. Avant 1960, la table en a aussi (1914, 1925…). */
const YEARS = ['1960', '2300'] as const;

/** Rend une ligne « année TAB clés » par année où `get_from_directorium` a une antienne, de janvier à mars. */
const QUERY_SCRIPT = [
  'use strict;',
  'use warnings;',
  'require DivinumOfficium::Directorium;',
  'my ($first, $last) = @ARGV;',
  'for my $year ($first .. $last) {',
  '  my @found;',
  '  for my $month (1 .. 3) {',
  '    for my $day (1 .. 31) {',
  '      my $key = sprintf("seant%02i-%02i", $month, $day);',
  "      my ($file) = DivinumOfficium::Directorium::get_from_directorium('stransfer', 'Rubrics 1960 - 1960', $key, $year);",
  '      push(@found, "$key=$file") if $file;',
  '    }',
  '  }',
  '  print $year, chr(9), join(" ", @found), chr(10) if @found;',
  '}',
].join('\n');

/** Phrase des documents, la même partout, avec ses bornes. */
const YEARS_SENTENCE = new RegExp(
  `de ${YEARS[0]} à ${YEARS[1]}, (?:qu'en|en) 1998, 2004, 2009 et 2011, puis à partir de 2088`,
  'gu',
);

/** Où elle est écrite, et combien de fois. */
const DOCUMENTS: readonly (readonly [path: string, count: number])[] = [
  ['docs/decisions/0010-moteur-de-l-office-divin.md', 2],
  ['docs/office.md', 1],
  ['packages/liturgy-engine/src/office/texts/antiphon-and-versicle.ts', 1],
];

test(
  'table de DO, de 1960 à 2300 : 1998, 2004, 2009 et 2011, puis à partir de 2088 ; aucun jour de 2020-2050',
  () => {
    const run = spawnSync(requirePerl(), ['-I', join(COPY, 'web', 'cgi-bin'), '-e', QUERY_SCRIPT, ...YEARS], {
      env: { ...process.env, DIRECTORIUM_DATA_PATH: join(COPY, 'web', 'www', 'Tabulae') },
      encoding: 'utf8',
    });
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    const rows = run.stdout
      .trimEnd()
      .split('\n')
      .map((line) => line.split('\t') as [year: string, keys: string]);
    expect(rows.map(([year]) => Number(year))).toEqual([
      1998, 2004, 2009, 2011, 2088, 2093, 2095, 2099, 2150, 2156, 2161, 2163, 2218, 2224, 2229, 2231,
    ]);
    expect(Object.fromEntries(rows)).toMatchObject({
      1998: 'seant02-13=Quadp1-1 seant02-19=Quadp2-0 seant02-20=Quadp2-0',
      2004: 'seant02-13=Quadp1-1 seant02-19=Quadp2-0 seant02-20=Quadp2-0',
      2095: 'seant02-25=Quadp1-4',
    });
  },
  ORACLE_TIMEOUT_MS,
);

test.each(DOCUMENTS)('%s dit ces années', (path, count) => {
  // Une ligne coupée, dans un paragraphe ou un commentaire, se lit d'une traite.
  const text = readFileSync(join(REPOSITORY_ROOT, path), 'utf8').replace(/\s*\n[\s*]*/gu, ' ');
  expect(text.match(YEARS_SENTENCE) ?? []).toHaveLength(count);
});
