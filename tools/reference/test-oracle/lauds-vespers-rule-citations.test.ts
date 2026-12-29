// Lignes de Perl que citent les règles de Laudes et de Vêpres (phase 5, lot L10) : chaque plage citée contient ce que la
// règle en dit. Une ligne prise à une autre branche se voit. Exige la copie de Divinum Officium (npm run test:oracle) ;
// Perl n'est pas lancé.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { RULE_CATALOGUE, RULE_IDS } from '@vigilia/liturgy-engine';

const HOURS = join(DEFAULT_CONTENT_PATHS.divinumOfficiumCache, 'web', 'cgi-bin', 'horas');
if (!existsSync(HOURS)) {
  throw new Error(`Copie de Divinum Officium absente (${HOURS}) : lance « npm run contenu:sources ».`);
}

/** Fichiers cités, sous leur sigle ou leur chemin. */
const FILES: Readonly<Record<string, string>> = {
  ps: 'specials/psalmi.pl',
  sp: 'specials.pl',
  ho: 'horas.pl',
  hc: 'horascommon.pl',
  'web/cgi-bin/horas/specials/hymni.pl': 'specials/hymni.pl',
  'web/cgi-bin/horas/specials/capitulis.pl': 'specials/capitulis.pl',
  'web/cgi-bin/horas/specials/preces.pl': 'specials/preces.pl',
};

/** Ce que contient chaque plage : l'instruction de DO que la règle décrit. */
const EXPECTED: Readonly<Record<string, string>> = {
  'ps 391-394': '@psalmi = split("\\n", $psalmi{"Day$dayofweek $name"});',
  'ps 402-409': '@antiphones = split("\\n", $psalmi{"Day$dayofweek Laudes3"});',
  'ps 443-478': 'if (!$w && exists($w{"Ant $hora"})) {',
  'ps 450-455': "getproprium('Ant Vespera 3', $lang, 1);",
  'ps 470-478': 'getproprium("Ant $hora", $lang, 1);',
  'ps 493-509': '@p = split("\\n", $psalmi{"Day0 $h"});',
  'ps 518': '@p = @psalmi;',
  'ps 565-594': '$rule =~ /Psalm5 (Vespera)=([0-9]+)/i',
  'ps 611-614': '($antiphones[$i] =~ /\\;\\;[0-9\\;\\n]+/ && !$aflag) ? $antiphones[$i]',
  'ps 632-650': '$psalmi[0] =~ s/.*(?=;;)/ alleluia_ant($lang) /e;',
  'sp 582-627': 'sub getantvers {',
  'sp 646-660': 'sub getfrompsalterium {',
  'ho 486-493': '$ant = $specials{"Adv Ant $day"};',
  'ho 547-565': "getantvers('Ant', $key, $lang);",
  'hc 1636-1651': 'sub emberday {',
  'hc 1971-1985': '|| $rule =~ /Laudes 2/i',
  'web/cgi-bin/horas/specials/hymni.pl 67-104': 'getproprium("$name", $lang, 1);',
  'web/cgi-bin/horas/specials/hymni.pl 106-121': "$name = gettempora('Hymnus major')",
  'web/cgi-bin/horas/specials/capitulis.pl 5-37': "my $name = 'Capitulum Laudes';",
  'web/cgi-bin/horas/specials/preces.pl 16-36': '|| emberday()',
};

/** Plages d'une citation (« l. 450-455, 470-478 »), une par une : fichier, première et dernière ligne. */
const listRanges = ({ file, lines }: { readonly file: string; readonly lines: string }): readonly string[] =>
  lines
    .replace(/^l\. /u, '')
    .split(', ')
    .map((range) => `${file} ${range}`);

const CITED = new Set(
  RULE_IDS.filter((id) => /^(?:lauds|vespers)\./u.test(id)).flatMap((id) =>
    RULE_CATALOGUE[id].doSource.flatMap(listRanges),
  ),
);

/** Lignes d'une plage, espaces réduits. */
function readRange(cited: string): string {
  const [, file = '', first = '', last = first] = /^(\S+) (\d+)(?:-(\d+))?$/u.exec(cited) ?? [];
  const lines = readFileSync(join(HOURS, FILES[file] ?? ''), 'utf8').split('\n');
  return lines.slice(Number(first) - 1, Number(last)).join('\n');
}

describe('lignes de DO citées par les règles de Laudes et de Vêpres', () => {
  test('chaque plage citée est à la table, et elle seule', () => {
    expect([...CITED].sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  test.each(Object.entries(EXPECTED))('%s', (cited, instruction) => {
    expect(readRange(cited)).toContain(instruction);
  });
});
