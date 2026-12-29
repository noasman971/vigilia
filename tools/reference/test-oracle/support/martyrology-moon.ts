// Lune et année que Divinum Officium (DO) annonce, demandées à `_luna` de sa copie, chargée telle quelle : le jour de la
// lune et son nom. Le Perl de l'oracle n'y sert pas : il calcule des heures entières, un jour à la fois.
import { spawnSync } from 'node:child_process';
import { buildPerlEnvironment } from '../../src/liturgy/run-oracle.ts';
import { COPY, requirePerl } from './oracle-process.ts';

/**
 * Une ligne par année, entre tabulations : « 2026 », puis un texte par jour, « Luna … Anno Dómini 2026 ».
 * `specprima.pl` attend dans `main` ce que `horas.pl` y met : ici, `leapyear` seul.
 */
const MOON_SCRIPT = [
  'use strict;',
  "use lib 'web/cgi-bin';",
  'use DivinumOfficium::Date qw(leapyear);',
  "do './web/cgi-bin/horas/specials/specprima.pl' or die($@ || $!);",
  "binmode(STDOUT, ':encoding(UTF-8)');",
  'my ($from, $to) = @ARGV;',
  'foreach my $year ($from .. $to) {',
  '  my @lengths = (31, leapyear($year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31);',
  "  my @moons = map { my $m = $_; map { _luna($m, $_, $year, 'Latin') } 1 .. $lengths[$m - 1] } 1 .. 12;",
  '  chomp(@moons);',
  '  print join("\\t", $year, @moons), "\\n";',
  '}',
].join('\n');

/** Une année ordinaire tient en 17 000 octets. */
const MAX_OUTPUT = 64 * 1024 * 1024;

/**
 * Lune et année de chaque jour, « Luna … Anno Dómini … », année par année.
 * @param from Première année, à partir de 1582 (DO refuse avant).
 * @param to Dernière année, comprise.
 */
export function readMoonTexts(from: number, to: number): ReadonlyMap<number, readonly string[]> {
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
        const [year = '', ...moons] = line.trim().split('\t');
        return [Number(year), moons];
      }),
  );
}
