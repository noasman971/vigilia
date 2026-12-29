/**
 * Chemins de l'oracle des heures et de sa comparaison (phase 5, lot L2), et de sa passe du Petit Office (lot L16).
 *
 * Les sorties contiennent des textes : elles restent sous `.cache/reference/liturgy/hours/` et
 * `.cache/reference/liturgy/little-office/`, jamais versionnées, jamais en artefact de CI.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REFERENCE_CACHE_DIRECTORY, describeRepositoryPath } from '../paths.ts';

/** Script Perl qui interroge le moteur de Divinum Officium, heure par heure. */
export const HOURS_ORACLE_SCRIPT_PATH = fileURLToPath(new URL('../../perl/hours-oracle.pl', import.meta.url));

/** Scripts qui font l'oracle des heures : nom affiché → chemin. Leurs empreintes entrent dans la clé de cache. */
export const HOURS_ORACLE_SCRIPTS: Readonly<Record<string, string>> = {
  [describeRepositoryPath(HOURS_ORACLE_SCRIPT_PATH)]: HOURS_ORACLE_SCRIPT_PATH,
};

/** Script du Petit Office de la Sainte Vierge : il lance le précédent, avec l'office votif « C12 ». */
export const LITTLE_OFFICE_ORACLE_SCRIPT_PATH = fileURLToPath(
  new URL('../../perl/little-office-oracle.pl', import.meta.url),
);

/** Scripts qui font la passe du Petit Office : les deux, puisque l'un lance l'autre. */
export const LITTLE_OFFICE_ORACLE_SCRIPTS: Readonly<Record<string, string>> = {
  ...HOURS_ORACLE_SCRIPTS,
  [describeRepositoryPath(LITTLE_OFFICE_ORACLE_SCRIPT_PATH)]: LITTLE_OFFICE_ORACLE_SCRIPT_PATH,
};

/** Dossier des sorties, à part de celui de l'oracle du calendrier et de la messe. */
export const DEFAULT_HOURS_OUTPUT_DIRECTORY = join(REFERENCE_CACHE_DIRECTORY, 'liturgy', 'hours');

/** Dossier des sorties du Petit Office : mêmes noms de fichiers, autre dossier, autre manifeste. */
export const DEFAULT_LITTLE_OFFICE_OUTPUT_DIRECTORY = join(
  REFERENCE_CACHE_DIRECTORY,
  'liturgy',
  'little-office',
);

/** Nom du manifeste, dans le dossier des sorties. */
export const HOURS_MANIFEST_FILE_NAME = 'hours-manifest.json';

/** Rapports de la comparaison des heures (avec textes). */
export const DEFAULT_HOURS_REPORT_DIRECTORY = join(DEFAULT_HOURS_OUTPUT_DIRECTORY, 'comparison');

/** Nombres attendus de la comparaison des heures, versionnés, sans texte. */
export const HOURS_EXPECTED_COUNTS_PATH = fileURLToPath(
  new URL('../../hours-expected-counts.json', import.meta.url),
);

/**
 * Nom de la sortie d'un mois.
 * @param month Mois civil, « AAAA-MM ».
 */
export function describeHoursFileName(month: string): string {
  return `hours-${month}.jsonl`;
}
