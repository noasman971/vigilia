// Jour de la lune que Divinum Officium (DO) annonce, demandé à `_luna_day` de sa copie, chargée telle quelle. Le Perl de
// l'oracle n'y sert pas : il calcule des heures entières, un jour à la fois.
import { spawnSync } from 'node:child_process';
import { buildPerlEnvironment } from '../../src/liturgy/run-oracle.ts';
import { COPY, requirePerl } from './oracle-process.ts';

/**
 * Une ligne par année : « 2026 13 14 15 … », un nombre par jour. `specprima.pl` attend dans `main` ce que `horas.pl` y
 * met : ici, `leapyear` seul.
 */
const MOON_SCRIPT = [
  'use strict;',
  "use lib 'web/cgi-bin';",
  'use DivinumOfficium::Date qw(leapyear);',
  "do './web/cgi-bin/horas/specials/specprima.pl' or die($@ || $!);",
  'my ($from, $to) = @ARGV;',
  'foreach my $year ($from .. $to) {',
  '  my @lengths = (31, leapyear($year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31);',
  '  my @moons = map { my $m = $_; map { _luna_day($m, $_, $year) } 1 .. $lengths[$m - 1] } 1 .. 12;',
  '  print join(" ", $year, @moons), "\\n";',
  '}',
].join('\n');

/** Ce que donne une année ordinaire tient en 1 300 caractères. */
const MAX_OUTPUT = 64 * 1024 * 1024;

/**
 * Lune de chaque jour, année par année.
 * @param from Première année, à partir de 1582 (DO refuse avant).
 * @param to Dernière année, comprise.
 */
export function readMoonDays(from: number, to: number): ReadonlyMap<number, readonly number[]> {
  const run = spawnSync(requirePerl(), ['-e', MOON_SCRIPT, String(from), String(to)], {
    cwd: COPY,
    encoding: 'utf8',
    env: buildPerlEnvironment(process.env),
    maxBuffer: MAX_OUTPUT,
  });
  if (run.error !== undefined) throw run.error;
  if (run.status !== 0 || run.stderr !== '') throw new Error(`Perl : code ${run.status}.\n${run.stderr}`);
  return new Map(
    run.stdout
      .trim()
      .split('\n')
      .map((line) => {
        const [year = 0, ...moonDays] = line.trim().split(' ').map(Number);
        return [year, moonDays];
      }),
  );
}
