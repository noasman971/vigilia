/**
 * Lecture des sorties de l'oracle pour la comparaison liturgique (ADR 0008, sections 8.2 et 8.9).
 *
 * Avant toute comparaison, le manifeste doit couvrir chaque sortie demandée (office, messe, propres de
 * chaque année ; ordinaire si une clé `missa.ordinary.*` est active), au commit épinglé de Divinum Officium, sans diagnostic non nul, et chaque fichier doit
 * avoir encore l'empreinte notée au manifeste. Sinon : comparaison impossible (relancer
 * `liturgie:oracle`).
 *
 * Empreinte d'une sortie pour `oracleFingerprints` : sha256 de ses lignes, chacune suivie de « \n »,
 * sans celles des jours dépendant de la plateforme (`platformDependentDays`), sur toute plateforme :
 * les deux plateformes peuvent ainsi la comparer. Sans tel jour, c'est l'empreinte du fichier, celle
 * du manifeste. Ordinaire : les définitions n'y entrent pas (chaque messe cite ses textes par leur
 * empreinte) ; l'empreinte n'est donc jamais celle du fichier. Ces jours ne sont ôtés de la comparaison elle-même que sur la plateforme qui n'est pas
 * la référence (`excludedDates`).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeRepositoryPath } from '../paths.ts';
import { computeSha256Label } from './oracle-fingerprints.ts';
import {
  parseOracleLine,
  type MassDayLine,
  type OfficeDayLine,
  type OracleOutputKind,
  type ProperLine,
} from './oracle-line.ts';
import { readOracleManifest, type OracleManifest } from './oracle-manifest.ts';
import { ORACLE_MANIFEST_FILE_NAME, describeOracleOutputFileName } from './oracle-paths.ts';
import {
  createOrdinaryLineReader,
  isOrdinaryDefinition,
  type CallTexts,
  type OrdinaryMassTexts,
} from './ordinary-output.ts';
import { listOutputProblems } from './run-oracle.ts';

/** Commande qui produit l'oracle attendu par la comparaison. */
export const ORACLE_RUN_COMMAND = 'npm run liturgie:oracle -- --from 2020 --to 2050 --propers --ordinary';

/** Sorties toujours lues, propres compris (leurs empreintes sont contrôlées). */
const COMPARED_OUTPUT_KINDS: readonly OracleOutputKind[] = ['horas', 'missa', 'propers'];

/** Ordinaire d'une année : messes (`<date>|<messe>`), et prières `$Nom` communes à toutes. */
export type OracleOrdinary = {
  readonly masses: ReadonlyMap<string, OrdinaryMassTexts>;
  readonly prayers: CallTexts;
};

/** Une année de l'oracle, lignes validées et rangées par date. */
export type OracleYear = {
  year: number;
  office: Map<string, OfficeDayLine>;
  /** Messes de chaque date, par numéro croissant. */
  masses: Map<string, MassDayLine[]>;
  /** Lignes des propres par messe (`<date>|<messe>`) ; `null` si elles ne sont pas lues. */
  propers: Map<string, ProperLine[]> | null;
  /** Ordinaire ; `null` s'il n'est pas lu. */
  ordinary: OracleOrdinary | null;
  /** Lignes des propres comparées (hors des jours exclus). */
  properLineCount: number;
  /** Nom de sortie → empreinte de ses lignes hors des jours dépendant de la plateforme. */
  fingerprints: Record<string, string>;
};

/** Date d'une ligne canonique de l'oracle, lue sans analyser la ligne. */
const LINE_DATE_PATTERN = /"date":"(\d{4}-\d{2}-\d{2})"/u;

/** Jours ôtés : de l'empreinte (`platformDependentDays`), et de la comparaison (`excludedDates`). */
export type OracleDateFilters = {
  fingerprintExcludedDates: ReadonlySet<string>;
  excludedDates: ReadonlySet<string>;
};

function readLineDate(line: string): string {
  return LINE_DATE_PATTERN.exec(line)?.[1] ?? '';
}

/** Lignes à comparer d'une sortie, et l'empreinte des lignes hors des jours dépendant de la plateforme. */
function readOutputLines(path: string, filters: OracleDateFilters): { lines: string[]; fingerprint: string } {
  const hash = createHash('sha256');
  const all = readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line !== '');
  for (const line of all) {
    if (isOrdinaryDefinition(line) || filters.fingerprintExcludedDates.has(readLineDate(line))) continue;
    hash.update(`${line}\n`);
  }
  const lines = all.filter((line) => !filters.excludedDates.has(readLineDate(line)));
  return { lines, fingerprint: `sha256:${hash.digest('hex')}` };
}

function groupMasses(lines: readonly string[]): Map<string, MassDayLine[]> {
  const masses = new Map<string, MassDayLine[]>();
  for (const text of lines) {
    const line = parseOracleLine(text, 'missa') as MassDayLine;
    masses.set(line.date, [...(masses.get(line.date) ?? []), line]);
  }
  for (const list of masses.values()) list.sort((left, right) => left.massNumber - right.massNumber);
  return masses;
}

function groupPropers(lines: readonly string[]): Map<string, ProperLine[]> {
  const propers = new Map<string, ProperLine[]>();
  for (const text of lines) {
    const line = parseOracleLine(text, 'propers') as ProperLine;
    const unit = `${line.date}|${line.massNumber}`;
    propers.set(unit, [...(propers.get(unit) ?? []), line]);
  }
  return propers;
}

function readOrdinary(lines: readonly string[]): OracleOrdinary {
  const reader = createOrdinaryLineReader();
  const masses = new Map<string, OrdinaryMassTexts>();
  for (const text of lines) {
    const mass = reader.readLine(text);
    if (mass !== null) masses.set(`${mass.date}|${mass.massNumber}`, mass);
  }
  return { masses, prayers: reader.readPrayers() };
}

/** Lignes de l'office, par date. */
function groupOffice(lines: readonly string[]): Map<string, OfficeDayLine> {
  return new Map(
    lines.map((text) => parseOracleLine(text, 'horas') as OfficeDayLine).map((line) => [line.date, line]),
  );
}

/** Ce qui est lu d'une année : propres analysés ou non, ordinaire lu ou non, jours ôtés. */
export type OracleYearOptions = OracleDateFilters & {
  shouldParsePropers: boolean;
  /** Faux : la sortie `ordinary` n'est pas ouverte (elle peut manquer). */
  shouldReadOrdinary: boolean;
};

/**
 * Lit une année de l'oracle.
 * @param directory Dossier des sorties.
 * @param year Année civile.
 * @param options Propres analysés ou non, ordinaire lu ou non ; jours ôtés de l'empreinte et de la
 *   comparaison.
 * @throws Error si une sortie manque ou si une ligne est invalide.
 */
export function readOracleYear(directory: string, year: number, options: OracleYearOptions): OracleYear {
  const fingerprints: Record<string, string> = {};
  const read = (kind: OracleOutputKind): string[] => {
    const fileName = describeOracleOutputFileName(kind, year);
    const output = readOutputLines(join(directory, fileName), options);
    fingerprints[fileName] = output.fingerprint;
    return output.lines;
  };
  const office = groupOffice(read('horas'));
  const masses = groupMasses(read('missa'));
  const properLines = read('propers');
  return {
    year,
    office,
    masses,
    propers: options.shouldParsePropers ? groupPropers(properLines) : null,
    ordinary: options.shouldReadOrdinary ? readOrdinary(read('ordinary')) : null,
    properLineCount: properLines.length,
    fingerprints,
  };
}

/** Problèmes d'une sortie au manifeste : absente, d'un autre fichier, ou diagnostic non nul. */
function listManifestOutputProblems(manifest: OracleManifest, directory: string, fileName: string): string[] {
  const output = manifest.outputs[fileName];
  const path = join(directory, fileName);
  if (output === undefined || !existsSync(path)) return [`${fileName} : absente du manifeste ou du dossier`];
  const problems = listOutputProblems(fileName, output);
  if (computeSha256Label(readFileSync(path)) !== output.sha256) {
    problems.push(`${fileName} : fichier modifié depuis le manifeste`);
  }
  return problems;
}

/**
 * Lit et contrôle le manifeste de l'oracle pour les années comparées.
 * @param directory Dossier des sorties.
 * @param years Années comparées.
 * @param pinnedCommit Commit épinglé de Divinum Officium (`divinum-officium.json`).
 * @param shouldReadOrdinary Exiger aussi l'ordinaire (une clé `missa.ordinary.*` est active).
 * @returns Le manifeste.
 * @throws Error en français, avec la commande à relancer, si l'oracle ne convient pas.
 */
export function readComparedOracleManifest(
  directory: string,
  years: readonly number[],
  pinnedCommit: string,
  shouldReadOrdinary: boolean,
): OracleManifest {
  const manifest = readOracleManifest(directory, ORACLE_MANIFEST_FILE_NAME);
  const label = describeRepositoryPath(directory);
  if (manifest === null) throw new Error(`Oracle absent dans ${label}. Lance « ${ORACLE_RUN_COMMAND} ».`);
  if (manifest.cacheKey.divinumOfficiumCommit !== pinnedCommit) {
    throw new Error(
      `Oracle d'un autre commit de Divinum Officium (${manifest.cacheKey.divinumOfficiumCommit}, ` +
        `épinglé : ${pinnedCommit}). Lance « ${ORACLE_RUN_COMMAND} ».`,
    );
  }
  const kinds: OracleOutputKind[] = [
    ...COMPARED_OUTPUT_KINDS,
    ...(shouldReadOrdinary ? ['ordinary' as const] : []),
  ];
  const problems = years.flatMap((year) =>
    kinds.flatMap((kind) =>
      listManifestOutputProblems(manifest, directory, describeOracleOutputFileName(kind, year)),
    ),
  );
  if (problems.length > 0) {
    throw new Error(
      `Oracle inutilisable (${label}) :\n- ${problems.join('\n- ')}\nLance « ${ORACLE_RUN_COMMAND} ».`,
    );
  }
  return manifest;
}
