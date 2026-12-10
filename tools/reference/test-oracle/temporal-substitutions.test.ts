// Fidélité des deux lectures de Tabulae/Tempora/Generale.txt à load_tempora de Divinum Officium
// (ADR 0008, section 4.4), avec Perl et la copie (npm run test:oracle ; sans elles, ce fichier échoue
// avec un message qui dit quoi faire). content-builder (table temporal_substitutions) et l'outil de
// l'oracle (temporal-substitutions-1960.json) suivent le même algorithme, écrit deux fois : le contrôle
// croisé de liturgie:comparer ne dit pas s'il est fidèle. Ici, chaque clé est demandée à
// get_from_directorium('tempora', …) de Directorium.pm, chargé tel quel depuis la copie, sur un fichier
// factice (noms inventés « Fict… »), puis sur Generale.txt de la copie. Aucun texte liturgique : des
// noms de fichiers.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS, selectTemporalSubstitutions } from '@vigilia/content-builder';
import {
  TEMPORAL_SUBSTITUTIONS_SOURCE_PATH,
  TEMPORAL_SUBSTITUTIONS_VERSION,
  selectTemporalSubstitutions1960,
} from '../src/liturgy/temporal-substitutions-1960.ts';
import { locatePerl, PERL_NOT_FOUND_MESSAGE } from '../src/perl-runtime.ts';

const COPY = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
const TABULAE = join(COPY, 'web', 'www', 'Tabulae');
if (!existsSync(join(COPY, 'web', 'cgi-bin', 'DivinumOfficium', 'Directorium.pm'))) {
  throw new Error(`Copie de Divinum Officium absente (${COPY}) : lance « npm run contenu:sources ».`);
}
const perl = locatePerl();
if (perl === null) throw new Error(PERL_NOT_FOUND_MESSAGE);
const PERL = perl.executable;

/**
 * Lit une clé par ligne sur l'entrée standard et rend « clé TAB valeur », valeur de
 * `get_from_directorium('tempora', version, clé)` (vide si la clé n'est pas gardée). Directorium.pm lit
 * ses tables dans DIRECTORIUM_DATA_PATH (l. 24), comme pour les tests de Divinum Officium.
 */
const QUERY_SCRIPT = [
  'use strict;',
  'use warnings;',
  'require DivinumOfficium::Directorium;',
  'my $version = shift @ARGV;',
  'while (my $key = <STDIN>) {',
  '  chomp $key;',
  "  my $value = DivinumOfficium::Directorium::get_from_directorium('tempora', $version, $key);",
  '  print $key, chr(9), $value, chr(10);',
  '}',
].join('\n');

const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);
const CRLF = String.fromCharCode(13, 10);

/** Fichier factice : un cas de load_tempora par ligne (marque d'ordre des octets, CRLF). */
const SAMPLE = [
  `${BYTE_ORDER_MARK}C99-01=Votive/Fictum;;1960 Newcal`,
  'Tempora/Fict1-0=Tempora/Fict1-0o;;1570',
  'Tempora/Fict2-0=Tempora/Fict2-0r;;1960 Newcal',
  'Tempora/Fict3-0=Tempora/Fict3-0r',
  'Tempora/Fict4-0=Tempora/Fict4-0r ;; DA',
  'Tempora/Fict5-0=Tempora/Fict5-0a;;1960',
  'Tempora/Fict6-0=Tempora/Fict6-0r;;19601',
  'Tempora/Fict7-0=Tempora/Fict7-0r;;0',
  'Tempora/Fict8-0=Tempora/Fict8-0r ;; 0',
  'Tempora/Fict9-0=Tempora/Fict9-0r;;00',
  'Tempora/Fict10-0;;1570',
  'Tempora/Fict11-0=Tempora/Fict11-0r;;',
  'Tempora/Fict12-0=Tempora/Fict12-0r;;1570;;1960',
  '',
  'Tempora/Fict5-0=Tempora/Fict5-0b;;1960',
  'Tempora/Fict13-0=Tempora/Fict13-0r;;1960',
  'Tempora/Fict13-0=Tempora/Fict13-0x;;1570',
  'Tempora/Fict14-0=Tempora/Fict14-0r;;M1960',
  'Tempora/Fict15-0=Tempora/Fict15-0r;;0 ',
  '',
].join(CRLF);

/** Ce que rend Divinum Officium pour les clés du fichier factice (vide : ligne non gardée). */
const SAMPLE_EXPECTED: Record<string, string> = {
  'C99-01': 'Votive/Fictum',
  'Tempora/Fict1-0': '',
  'Tempora/Fict2-0': 'Tempora/Fict2-0r',
  'Tempora/Fict3-0': 'Tempora/Fict3-0r',
  'Tempora/Fict4-0': '',
  'Tempora/Fict5-0': 'Tempora/Fict5-0b',
  'Tempora/Fict6-0': 'Tempora/Fict6-0r',
  'Tempora/Fict7-0': 'Tempora/Fict7-0r',
  'Tempora/Fict8-0': 'Tempora/Fict8-0r',
  'Tempora/Fict9-0': '',
  'Tempora/Fict10-0': '',
  'Tempora/Fict11-0': 'Tempora/Fict11-0r',
  'Tempora/Fict12-0': '',
  'Tempora/Fict13-0': 'Tempora/Fict13-0r',
  'Tempora/Fict14-0': 'Tempora/Fict14-0r',
  'Tempora/Fict15-0': '',
};

/** Clés d'un fichier au format de Generale.txt (toutes versions), dans l'ordre, sans doublon. */
function listKeys(text: string): string[] {
  const content = text.startsWith(BYTE_ORDER_MARK) ? text.slice(1) : text;
  const keys = content
    .split(/\r?\n/u)
    .map((line) => (line.split(/\s*;;\s*/u)[0] ?? '').split('=')[0] ?? '')
    .filter((key) => key !== '');
  return [...new Set(keys)];
}

/** Clés demandées : celles du fichier, et les mêmes avec « .txt » (clé de `resolveTempNat`). */
function listQueriedKeys(text: string): string[] {
  return listKeys(text).flatMap((key) => [key, `${key}.txt`]);
}

/** Lignes non vides d'une sortie, sans « \r » final. */
function splitOutputLines(output: string): string[] {
  return output
    .split('\n')
    .map((line) => line.replace(/\r$/u, ''))
    .filter((line) => line !== '');
}

/**
 * Valeurs de Divinum Officium, `dataFolder` tenant lieu de `web/www/Tabulae`, et avertissements de
 * Perl (sortie d'erreur, une ligne chacun).
 */
function queryDivinumOfficium(
  dataFolder: string,
  keys: readonly string[],
): { values: Record<string, string>; warnings: string[] } {
  const run = spawnSync(
    PERL,
    ['-I', join(COPY, 'web', 'cgi-bin'), '-e', QUERY_SCRIPT, TEMPORAL_SUBSTITUTIONS_VERSION],
    {
      input: `${keys.join('\n')}\n`,
      env: { ...process.env, DIRECTORIUM_DATA_PATH: dataFolder },
      encoding: 'utf8',
    },
  );
  expect(run.error).toBeUndefined();
  expect(run.status).toBe(0);
  const entries = splitOutputLines(run.stdout).map((line) => line.split('\t') as [string, string]);
  expect(entries.map(([key]) => key)).toEqual(keys);
  return {
    values: Object.fromEntries(entries.map(([key, value = '']) => [key, value])),
    warnings: splitOutputLines(run.stderr),
  };
}

/** Valeurs des deux lectures de Vigilia (vide : ligne non gardée). */
function readVigiliaValues(text: string, keys: readonly string[]): Record<string, Record<string, string>> {
  const builder = selectTemporalSubstitutions(text);
  const oracle = selectTemporalSubstitutions1960(text);
  const builderValues = new Map(
    [...builder.substitutions, ...builder.excluded].map((entry) => [entry.fromFile, entry.toFile]),
  );
  const oracleValues = new Map(
    [...oracle.substitutions, ...oracle.excluded].map((entry) => [entry.from, entry.to]),
  );
  return {
    builder: Object.fromEntries(keys.map((key) => [key, builderValues.get(key) ?? ''])),
    oracle: Object.fromEntries(keys.map((key) => [key, oracleValues.get(key) ?? ''])),
  };
}

describe('lectures de Generale.txt face à load_tempora de Divinum Officium', () => {
  let directory = '';
  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'vigilia-test-tempora-'));
    mkdirSync(join(directory, 'Tempora'));
    copyFileSync(join(TABULAE, 'data.txt'), join(directory, 'data.txt'));
    writeFileSync(join(directory, 'Tempora', 'Generale.txt'), SAMPLE);
  });
  afterAll(() => rmSync(directory, { recursive: true, force: true }));

  test('fichier factice : versions « 0 », vide, « 00 », « 0 » suivi d’une espace, clé répétée, sans « = »', () => {
    const keys = listQueriedKeys(SAMPLE);
    const divinumOfficium = queryDivinumOfficium(directory, keys);
    const expected = Object.fromEntries(keys.map((key) => [key, SAMPLE_EXPECTED[key] ?? '']));
    expect(divinumOfficium.values).toEqual(expected);
    // La ligne vide du milieu : load_tempora la garde (pas de version), puis coupe une valeur
    // indéfinie (Directorium.pm, l. 119) ; rien n'entre au hachage. Les deux lectures l'ignorent.
    expect(divinumOfficium.warnings).toHaveLength(1);
    expect(divinumOfficium.warnings[0]).toMatch(/^Use of uninitialized value \$line in split at /u);
    const vigilia = readVigiliaValues(SAMPLE, keys);
    expect(vigilia.builder).toEqual(divinumOfficium.values);
    expect(vigilia.oracle).toEqual(divinumOfficium.values);
  });

  test('Generale.txt de la copie : 26 clés gardées (25 du temporal et C05-18), aucune clé en « .txt »', () => {
    const text = readFileSync(join(COPY, ...TEMPORAL_SUBSTITUTIONS_SOURCE_PATH.split('/')), 'utf8');
    const keys = listQueriedKeys(text);
    const divinumOfficium = queryDivinumOfficium(TABULAE, keys);
    expect(divinumOfficium.warnings).toEqual([]);
    const kept = Object.entries(divinumOfficium.values).filter(([, value]) => value !== '');
    expect(kept).toHaveLength(26);
    expect(kept.filter(([key]) => key.endsWith('.txt'))).toEqual([]);
    const vigilia = readVigiliaValues(text, keys);
    expect(vigilia.builder).toEqual(divinumOfficium.values);
    expect(vigilia.oracle).toEqual(divinumOfficium.values);
  });
});
