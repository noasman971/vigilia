/**
 * Lignes de commande des heures : `liturgie:oracle -- --hours` et `liturgie:comparer -- --hours`. Lecture
 * des options et des mois, sans effet de bord. Les options sans `--hours` restent celles d'avant
 * (`oracle-command.ts`, `liturgy-command.ts`).
 */
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { resolveRepositoryPath } from '../paths.ts';
import { HOURS_VOTIVES, LITTLE_OFFICE_YEARS, findHoursPass, type HoursVotive } from './hours-pass.ts';
import { DEFAULT_HOURS_OUTPUT_DIRECTORY, DEFAULT_HOURS_REPORT_DIRECTORY } from './hours-paths.ts';

/** Option qui choisit les heures, dans les deux commandes. */
export const HOURS_FLAG = '--hours';

/** Option de l'oracle des heures qui choisit un office votif ; elle ne va qu'avec `HOURS_FLAG`. */
export const VOTIVE_OPTION = '--votive';

/** Processus Perl simultanés par défaut : le calcul est long, et l'ordinateur peut être partagé. */
export const DEFAULT_HOURS_JOBS = 4;

/** Rappel de l'usage de l'oracle des heures. */
export const HOURS_ORACLE_USAGE =
  `Usage : npm run liturgie:oracle -- --hours [--votive ${HOURS_VOTIVES.join('|')}] [--from <année|AAAA-MM>] ` +
  '[--to <année|AAAA-MM>] [--jobs <n>] [--output <dossier>] [--force]';

/** Rappel de l'usage de la comparaison des heures. */
export const HOURS_COMPARE_USAGE =
  'Usage : npm run liturgie:comparer -- --hours [--check | --update-expected-counts] ' +
  '[--from <année|AAAA-MM>] [--to <année|AAAA-MM>] [--hours-oracle <dossier>] [--oracle <dossier>] ' +
  '[--output <dossier>] [--base <base>]';

/** Rappel de l'usage de la comparaison des heures entières. */
export const WHOLE_HOURS_USAGE =
  `Usage : npm run liturgie:heures -- [--office engine|oracle | --votive ${HOURS_VOTIVES.join('|')}] ` +
  '[--from <année|AAAA-MM>] [--to <année|AAAA-MM>] [--hours-oracle <dossier>] [--base <base>] [--output <dossier>]';

/** Plage de mois civils « AAAA-MM », bornes comprises. */
export type MonthRange = { readonly first: string; readonly last: string };

/** Options de l'oracle des heures (chemin absolu). */
export type HoursOracleOptions = {
  /** Office votif, ou `null` : l'office du jour. */
  readonly votive: HoursVotive | null;
  /** Plages à calculer, dans l'ordre : une seule, sauf les années par défaut du Petit Office. */
  readonly ranges: readonly MonthRange[];
  readonly jobs: number;
  readonly output: string;
  readonly isForced: boolean;
};

/** Mode de la comparaison des heures : mêmes sens que `LiturgyCommandMode`. */
export type HoursCompareMode = 'report' | 'check' | 'update-expected-counts';

/** Options de la comparaison des heures (chemins absolus). */
export type HoursCompareOptions = {
  readonly mode: HoursCompareMode;
  /** Plage demandée, ou `null` : celle de `hours-expected-counts.json`. */
  readonly range: MonthRange | null;
  /** Dossier de l'oracle des heures. */
  readonly hoursOracle: string;
  /** Dossier de l'oracle du calendrier (contrôle croisé), ou `null` : celui par défaut. */
  readonly oracle: string | null;
  readonly output: string;
  /** Base de contenu que lit le moteur. */
  readonly base: string;
};

/** D'où vient l'office d'une heure entière : `engine`, le moteur le choisit ; `oracle`, il est lu dans l'oracle. */
export const OFFICE_ORIGINS = ['engine', 'oracle'] as const;

/** Origine de l'office. */
export type OfficeOrigin = (typeof OFFICE_ORIGINS)[number];

/** Options de la comparaison des heures entières (chemins absolus). */
export type WholeHoursOptions = {
  /** Office votif, ou `null` : l'office du jour. Le Petit Office est toujours celui que choisit le moteur. */
  readonly votive: HoursVotive | null;
  readonly office: OfficeOrigin;
  /** Plages demandées, dans l'ordre, ou `null` : celle de `hours-expected-counts.json`. */
  readonly ranges: readonly MonthRange[] | null;
  readonly hoursOracle: string;
  /** Base de contenu, ou `null` : la base publique. */
  readonly base: string | null;
  readonly output: string;
};

/** Années acceptées, comme `oracle-command.ts`. */
const MIN_YEAR = 1583;
const BOUND_PATTERN = /^(\d{4})(?:-(0[1-9]|1[0-2]))?$/u;

type RawOptions = { flags: Set<string>; values: Map<string, string> };

/** Range les arguments : drapeaux et options à valeur connus, le reste est refusé. */
function readRawOptions(
  args: readonly string[],
  known: { flags: readonly string[]; values: readonly string[]; usage: string },
): RawOptions {
  const raw: RawOptions = { flags: new Set(), values: new Map() };
  for (let index = 0; index < args.length; index++) {
    const name = args[index]!;
    const value = args[index + 1];
    if (known.flags.includes(name)) raw.flags.add(name);
    else if (known.values.includes(name) && value !== undefined && !value.startsWith('--')) {
      raw.values.set(name, value);
      index++;
    } else
      throw new Error(`Argument inconnu ou sans valeur : ${args.slice(index).join(' ')}\n${known.usage}`);
  }
  return raw;
}

/** Mois d'une borne : une année entière vaut de janvier à décembre. */
function readBound(name: string, value: string, usage: string): MonthRange {
  const match = BOUND_PATTERN.exec(value);
  if (match === null || Number(match[1]) < MIN_YEAR) {
    throw new Error(
      `${name} : année (dès ${MIN_YEAR}) ou mois « AAAA-MM » attendu, reçu « ${value} ».\n${usage}`,
    );
  }
  const [, year, month] = match;
  return month === undefined
    ? { first: `${year}-01`, last: `${year}-12` }
    : { first: `${year}-${month}`, last: `${year}-${month}` };
}

/** Plage demandée : une borne seule vaut pour les deux. `null` sans aucune borne. */
function readRange(values: ReadonlyMap<string, string>, usage: string): MonthRange | null {
  const from = values.get('--from') ?? values.get('--to');
  const to = values.get('--to') ?? values.get('--from');
  if (from === undefined || to === undefined) return null;
  const range = { first: readBound('--from', from, usage).first, last: readBound('--to', to, usage).last };
  if (range.first > range.last) throw new Error(`--from après --to.\n${usage}`);
  return range;
}

/** Office votif demandé ; l'office du jour sans rien dire. */
function readVotive(value: string | undefined, usage: string): HoursVotive | null {
  if (value === undefined) return null;
  const votive = HOURS_VOTIVES.find((candidate) => candidate === value);
  if (votive === undefined)
    throw new Error(`${VOTIVE_OPTION} : ${HOURS_VOTIVES.join(' ou ')} attendu, reçu « ${value} ».\n${usage}`);
  return votive;
}

/** Années de la passe du Petit Office, une plage chacune. */
const listLittleOfficeRanges = (usage: string): readonly MonthRange[] =>
  LITTLE_OFFICE_YEARS.map((year) => readBound('--from', year, usage));

/**
 * Lit les options de l'oracle des heures.
 * @param args Arguments, `--hours` compris.
 * @param currentYear Année courante : plage par défaut de l'office du jour (2020-2050 demande des heures de calcul). Celle
 *   du Petit Office : ses trois années (`LITTLE_OFFICE_YEARS`).
 * @throws Error en français, avec l'usage.
 */
export function readHoursOracleOptions(args: readonly string[], currentYear: number): HoursOracleOptions {
  const usage = HOURS_ORACLE_USAGE;
  const { flags, values } = readRawOptions(args, {
    flags: [HOURS_FLAG, '--force'],
    values: [VOTIVE_OPTION, '--from', '--to', '--jobs', '--output'],
    usage,
  });
  if (!flags.has(HOURS_FLAG)) throw new Error(`${VOTIVE_OPTION} ne va qu'avec ${HOURS_FLAG}.\n${usage}`);
  const votive = readVotive(values.get(VOTIVE_OPTION), usage);
  const range = readRange(values, usage);
  const defaultRanges =
    votive === null ? [readBound('--from', String(currentYear), usage)] : listLittleOfficeRanges(usage);
  const jobs = values.get('--jobs') ?? String(DEFAULT_HOURS_JOBS);
  if (!/^[1-9]\d?$/u.test(jobs))
    throw new Error(`--jobs : entier de 1 à 99 attendu, reçu « ${jobs} ».\n${usage}`);
  const output = values.get('--output');
  return {
    votive,
    ranges: range === null ? defaultRanges : [range],
    jobs: Number(jobs),
    output: output === undefined ? findHoursPass(votive).outputDirectory : resolveRepositoryPath(output),
    isForced: flags.has('--force'),
  };
}

/**
 * Lit les options de la comparaison des heures.
 * @param args Arguments, `--hours` compris.
 * @throws Error en français, avec l'usage : argument inconnu, modes incompatibles.
 */
export function readHoursCompareOptions(args: readonly string[]): HoursCompareOptions {
  const usage = HOURS_COMPARE_USAGE;
  const { flags, values } = readRawOptions(args, {
    flags: [HOURS_FLAG, '--check', '--update-expected-counts'],
    values: ['--from', '--to', '--hours-oracle', '--oracle', '--output', '--base'],
    usage,
  });
  if (flags.has('--check') && flags.has('--update-expected-counts')) {
    throw new Error(`--check et --update-expected-counts ne vont pas ensemble.\n${usage}`);
  }
  const range = readRange(values, usage);
  if (range !== null && flags.has('--check')) {
    throw new Error(`--check compare la plage de hours-expected-counts.json : ni --from ni --to.\n${usage}`);
  }
  const resolve = (name: string): string | null => {
    const value = values.get(name);
    return value === undefined ? null : resolveRepositoryPath(value);
  };
  return {
    mode: flags.has('--check')
      ? 'check'
      : flags.has('--update-expected-counts')
        ? 'update-expected-counts'
        : 'report',
    range,
    hoursOracle: resolve('--hours-oracle') ?? DEFAULT_HOURS_OUTPUT_DIRECTORY,
    oracle: resolve('--oracle'),
    output: resolve('--output') ?? DEFAULT_HOURS_REPORT_DIRECTORY,
    base: resolve('--base') ?? resolveRepositoryPath(DEFAULT_CONTENT_PATHS.publicDatabase),
  };
}

/** Origine de l'office demandée ; le moteur sans rien dire. */
function readOfficeOrigin(value: string | undefined, usage: string): OfficeOrigin {
  if (value === undefined) return 'engine';
  const origin = OFFICE_ORIGINS.find((candidate) => candidate === value);
  if (origin === undefined)
    throw new Error(`--office : engine ou oracle attendu, reçu « ${value} ».\n${usage}`);
  return origin;
}

/**
 * Lit les options de la comparaison des heures entières.
 * @param args Arguments.
 * @throws Error en français, avec l'usage.
 */
export function readWholeHoursOptions(args: readonly string[]): WholeHoursOptions {
  const usage = WHOLE_HOURS_USAGE;
  const { values } = readRawOptions(args, {
    flags: [],
    values: [VOTIVE_OPTION, '--office', '--from', '--to', '--hours-oracle', '--base', '--output'],
    usage,
  });
  const votive = readVotive(values.get(VOTIVE_OPTION), usage);
  const office = readOfficeOrigin(values.get('--office'), usage);
  if (votive !== null && office === 'oracle') {
    throw new Error(
      `--office oracle ne va pas avec ${VOTIVE_OPTION} : le moteur choisit le formulaire.\n${usage}`,
    );
  }
  const range = readRange(values, usage);
  const defaultRanges = votive === null ? null : listLittleOfficeRanges(usage);
  const base = values.get('--base');
  return {
    votive,
    office,
    ranges: range === null ? defaultRanges : [range],
    hoursOracle: resolveRepositoryPath(values.get('--hours-oracle') ?? findHoursPass(votive).outputDirectory),
    base: base === undefined ? null : resolveRepositoryPath(base),
    output: resolveRepositoryPath(values.get('--output') ?? DEFAULT_HOURS_REPORT_DIRECTORY),
  };
}

/**
 * Mois d'une plage, dans l'ordre.
 * @param range Plage de mois.
 */
export function listMonths(range: MonthRange): string[] {
  const months: string[] = [];
  let [year, month] = range.first.split('-').map(Number) as [number, number];
  for (;;) {
    const label = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
    if (label > range.last) return months;
    months.push(label);
    [year, month] = month === 12 ? [year + 1, 1] : [year, month + 1];
  }
}

/**
 * Jours d'un mois, dans l'ordre (« AAAA-MM-JJ »).
 * @param month Mois « AAAA-MM ».
 */
export function listMonthDates(month: string): string[] {
  const [year, number] = month.split('-').map(Number) as [number, number];
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`);
}

/**
 * Lendemain d'une date.
 * @param date Date « AAAA-MM-JJ ».
 */
export function findNextDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

/**
 * Plage telle qu'on la tape : « --from 2026 » pour une année entière, sinon les deux mois.
 * @param range Plage de mois.
 */
export function describeRangeOptions(range: MonthRange): string {
  const [firstYear, lastYear] = [range.first.slice(0, 4), range.last.slice(0, 4)];
  const isWholeYears = range.first.endsWith('-01') && range.last.endsWith('-12');
  return isWholeYears ? `--from ${firstYear} --to ${lastYear}` : `--from ${range.first} --to ${range.last}`;
}
