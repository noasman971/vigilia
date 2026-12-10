// Script « contenu:non-regression » : compare une base à une base de référence, texte par texte
// (ADR 0007, section 7). La logique est dans @vigilia/content-builder (compareContentDatabases).
// npm run contenu:non-regression
//   → --reference .cache/reference/public-phase-0.sqlite --candidate content/build/public.sqlite
// npm run contenu:non-regression -- --reference .cache/reference/prive-phase-0.sqlite \
//   --candidate content/private/prive.sqlite --output .cache/reference/non-regression/prive
// En local seulement : la base de référence n'existe pas en CI.
// Écrit summary.json (chiffres) et details.json (clés et textes des écarts) dans --output, par défaut
// .cache/reference/non-regression, ignoré par Git. La console n'affiche que des chiffres et des clés.
// Codes de sortie : 0 aucun écart inexpliqué ; 1 écart ; 2 comparaison impossible (base absente…).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_CONTENT_PATHS,
  compareContentDatabases,
  describeError,
  readComparableDatabase,
  readDivinumOfficiumConfig,
} from '@vigilia/content-builder';
import {
  DEFAULT_NON_REGRESSION_OUTPUT_DIRECTORY,
  PHASE_0_PUBLIC_DATABASE_PATH,
  describeRepositoryPath,
  resolveRepositoryPath,
} from './paths.ts';

const USAGE =
  'Usage : npm run contenu:non-regression [-- --reference <base> --candidate <base> --output <dossier>]';

const EXIT_DIFFERENCES = 1;
const EXIT_NOT_COMPARABLE = 2;

/** Écarts listés dans la console ; details.json les garde tous. */
const MAX_LISTED_UNEXPLAINED = 50;

type Options = { reference: string; candidate: string; output: string };

function readOptions(args: string[]): Options {
  const options: Options = {
    reference: PHASE_0_PUBLIC_DATABASE_PATH,
    candidate: DEFAULT_CONTENT_PATHS.publicDatabase,
    output: DEFAULT_NON_REGRESSION_OUTPUT_DIRECTORY,
  };
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index];
    const value = args[index + 1];
    if (value === undefined || !['--reference', '--candidate', '--output'].includes(name ?? '')) {
      throw new Error(`Argument inconnu ou sans valeur : ${args.slice(index).join(' ')}\n${USAGE}`);
    }
    const key = name!.slice(2) as keyof Options;
    options[key] = resolveRepositoryPath(value);
  }
  return options;
}

function readDatabase(path: string) {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    return readComparableDatabase(database);
  } finally {
    database.close();
  }
}

function describeKeys(keys: { domain: string; file: string; section: string; language: string }[]): string[] {
  return keys.map((key) => `${key.domain}/${key.file} [${key.section}] (${key.language})`);
}

let options: Options;
try {
  options = readOptions(process.argv.slice(2));
  for (const path of [options.reference, options.candidate]) {
    if (!existsSync(path)) throw new Error(`Base absente : ${describeRepositoryPath(path)}.`);
  }
} catch (error) {
  console.error(describeError(error));
  process.exit(EXIT_NOT_COMPARABLE);
}

try {
  const exclusions = readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig).exclusions;
  const comparison = compareContentDatabases(
    readDatabase(options.reference),
    readDatabase(options.candidate),
    exclusions,
  );
  const summary = {
    comparedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    reference: describeRepositoryPath(options.reference),
    candidate: describeRepositoryPath(options.candidate),
    isSuccessful: comparison.isSuccessful,
    ...comparison.summary,
  };
  mkdirSync(options.output, { recursive: true });
  writeFileSync(join(options.output, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  writeFileSync(join(options.output, 'details.json'), `${JSON.stringify(comparison.details, null, 1)}\n`);
  console.log(JSON.stringify(summary, null, 1));
  const unexplained = [
    ...describeKeys(comparison.details.missing).map((key) => `absent sans règle : ${key}`),
    ...describeKeys(comparison.details.added).map((key) => `ajouté : ${key}`),
    ...comparison.details.changed.map(
      ({ reference, fields }) => `changé (${fields.join(', ')}) : ${describeKeys([reference])[0]}`,
    ),
    ...describeKeys(comparison.details.presentButExcluded).map((key) => `présent mais exclu : ${key}`),
    ...comparison.details.calendarDifferences.map(
      (difference) => `calendrier : ${difference.monthDay}, position ${difference.position}`,
    ),
    ...comparison.details.temporalSubstitutionDifferences.map(
      (difference) => `remplacement du temporal : ${difference.fromFile}`,
    ),
  ];
  for (const line of unexplained.slice(0, MAX_LISTED_UNEXPLAINED)) console.log(`- ${line}`);
  if (unexplained.length > MAX_LISTED_UNEXPLAINED) {
    console.log(`- … et ${unexplained.length - MAX_LISTED_UNEXPLAINED} autres`);
  }
  console.log(
    comparison.isSuccessful
      ? `Non-régression : 0 différence inexpliquée. Rapports dans ${describeRepositoryPath(options.output)}.`
      : `Non-régression : ${unexplained.length} différence(s) inexpliquée(s). Détails dans ${describeRepositoryPath(options.output)}/details.json.`,
  );
  if (!comparison.isSuccessful) process.exitCode = EXIT_DIFFERENCES;
} catch (error) {
  console.error(`Comparaison impossible : ${describeError(error)}`);
  process.exitCode = EXIT_NOT_COMPARABLE;
}
