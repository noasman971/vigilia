/**
 * Passes de l'oracle des heures : l'office du jour, et le Petit Office de la Sainte Vierge (phase 5, lot L16).
 *
 * Même script de calcul, même forme de lignes. Chaque passe a son dossier, son manifeste et sa clé de cache : refaire
 * l'une ne touche jamais l'autre, et un dossier ne contient qu'une passe.
 */
import type { OracleHour } from './hours-line.ts';
import {
  DEFAULT_HOURS_OUTPUT_DIRECTORY,
  DEFAULT_LITTLE_OFFICE_OUTPUT_DIRECTORY,
  HOURS_ORACLE_SCRIPTS,
  HOURS_ORACLE_SCRIPT_PATH,
  LITTLE_OFFICE_ORACLE_SCRIPTS,
  LITTLE_OFFICE_ORACLE_SCRIPT_PATH,
} from './hours-paths.ts';

/** Offices votifs calculés, sous leur nom dans Divinum Officium (`$votive`). « C12 » : le Petit Office. */
export const HOURS_VOTIVES = ['C12'] as const;

/** Un office votif. */
export type HoursVotive = (typeof HOURS_VOTIVES)[number];

/**
 * Années de la passe du Petit Office : bissextile (2028, Pâques le 16 avril), Pâques tôt (2035, le 25 mars, jour de
 * l'Annonciation) et Pâques tard (2038, le 25 avril). Choix de l'ADR 0010 (5.2, « L16 »). D'autres années se demandent par
 * `--from` et `--to` ; celles déjà comparées : `docs/office.md`, section 12.
 */
export const LITTLE_OFFICE_YEARS = ['2028', '2035', '2038'] as const;

/** Une passe de l'oracle des heures. */
export type HoursPass = {
  readonly votive: HoursVotive | null;
  /** Nom de l'oracle, pour les messages : « Oracle des heures ». */
  readonly title: string;
  /** Options qui la choisissent, pour les messages. */
  readonly flags: string;
  /** Script Perl lancé. */
  readonly scriptPath: string;
  /** Scripts dont l'empreinte entre dans la clé de cache : nom affiché → chemin. */
  readonly scripts: Readonly<Record<string, string>>;
  readonly outputDirectory: string;
  /** Fichiers que l'office de chaque heure peut avoir ; `null` : aucun contrôle. */
  readonly winnerPattern: RegExp | null;
};

const DAY_OFFICE_PASS: HoursPass = {
  votive: null,
  title: 'Oracle des heures',
  flags: '--hours',
  scriptPath: HOURS_ORACLE_SCRIPT_PATH,
  scripts: HOURS_ORACLE_SCRIPTS,
  outputDirectory: DEFAULT_HOURS_OUTPUT_DIRECTORY,
  winnerPattern: null,
};

const LITTLE_OFFICE_PASS: HoursPass = {
  votive: 'C12',
  title: 'Oracle du Petit Office',
  flags: '--hours --votive C12',
  scriptPath: LITTLE_OFFICE_ORACLE_SCRIPT_PATH,
  scripts: LITTLE_OFFICE_ORACLE_SCRIPTS,
  outputDirectory: DEFAULT_LITTLE_OFFICE_OUTPUT_DIRECTORY,
  winnerPattern: /^Commune\/C12[ANQ]?\.txt$/u,
};

/**
 * Passe d'un office votif.
 * @param votive Office votif, ou `null` : l'office du jour.
 */
export function findHoursPass(votive: HoursVotive | null): HoursPass {
  return votive === null ? DAY_OFFICE_PASS : LITTLE_OFFICE_PASS;
}

/**
 * Contrôle qu'une heure est bien de l'office votif demandé : une passe où Divinum Officium aurait gardé l'office du jour
 * serait fausse sans qu'aucun diagnostic ne le dise.
 * @param hour Heure calculée.
 * @param winnerPattern Fichiers attendus (`HoursPass.winnerPattern`) ; `null` : aucun contrôle.
 * @throws Error en français, qui nomme l'heure et l'office trouvé.
 */
export function checkHourWinner({ date, hour, state }: OracleHour, winnerPattern: RegExp | null): void {
  if (winnerPattern === null || winnerPattern.test(state.winner)) return;
  throw new Error(`${date}, ${hour} : ${state.winner} n'est pas l'office votif demandé.`);
}
