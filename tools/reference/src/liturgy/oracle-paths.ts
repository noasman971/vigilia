/**
 * Chemins de l'oracle du calendrier et de la messe, et de la comparaison liturgique (ADR 0008,
 * sections 8.1, 8.2 et 8.7).
 *
 * Les sorties contiennent des textes : elles restent sous `.cache/reference/liturgy/oracle/`, jamais
 * versionnées, jamais en artefact de CI.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REFERENCE_CACHE_DIRECTORY } from '../paths.ts';
import type { OracleOutputKind } from './oracle-line.ts';

/** Script Perl qui interroge le moteur de Divinum Officium, jour par jour. */
export const LITURGY_ORACLE_SCRIPT_PATH = fileURLToPath(
  new URL('../../perl/liturgy-oracle.pl', import.meta.url),
);

/** Script Perl qui rend les tables de transfert de 1960. */
export const TRANSFER_TABLES_SCRIPT_PATH = fileURLToPath(
  new URL('../../perl/transfer-tables.pl', import.meta.url),
);

/** Code qui lit les lignes 1960 de `Tabulae/Tempora/Generale.txt` (son empreinte entre au manifeste). */
export const TEMPORAL_SUBSTITUTIONS_CODE_PATH = fileURLToPath(
  new URL('./temporal-substitutions-1960.ts', import.meta.url),
);

/** Dossier des sorties de l'oracle, ignoré par Git. */
export const DEFAULT_ORACLE_OUTPUT_DIRECTORY = join(REFERENCE_CACHE_DIRECTORY, 'liturgy', 'oracle');

/** Nom du manifeste, dans le dossier des sorties. */
export const ORACLE_MANIFEST_FILE_NAME = 'oracle-manifest.json';

/** Nom du fichier des empreintes par ligne, dans le dossier des sorties. */
export const ORACLE_LINE_FINGERPRINTS_FILE_NAME = 'oracle-line-fingerprints.json';

/** Nom des tables de transfert, dans le dossier des sorties. */
export const TRANSFER_TABLES_FILE_NAME = 'transfer-tables.json';

/** Nom des substitutions du temporal, dans le dossier des sorties. */
export const TEMPORAL_SUBSTITUTIONS_FILE_NAME = 'temporal-substitutions-1960.json';

/**
 * Nom d'une sortie annuelle de l'oracle.
 * @param kind Office, messe ou propres.
 * @param year Année civile.
 */
export function describeOracleOutputFileName(kind: OracleOutputKind, year: number): string {
  return `${kind}-${year}.jsonl`;
}

/** Classement des écarts de la comparaison liturgique, versionné (ADR 0008, section 8.7). */
export const LITURGY_CLASSIFICATIONS_PATH = fileURLToPath(
  new URL('../../liturgy-classifications.json', import.meta.url),
);

/** Nombres attendus de la comparaison liturgique, versionnés, sans texte (ADR 0008, section 8.7). */
export const LITURGY_EXPECTED_COUNTS_PATH = fileURLToPath(
  new URL('../../liturgy-expected-counts.json', import.meta.url),
);

/** Rapports de la comparaison liturgique (ils contiennent des textes : jamais versionnés). */
export const DEFAULT_LITURGY_REPORT_DIRECTORY = join(REFERENCE_CACHE_DIRECTORY, 'liturgy');

/** Sous-dossier des rapports d'impact (`--decision`, `--policy`). */
export const LITURGY_IMPACT_DIRECTORY_NAME = 'impact';

/**
 * Nombres mesurés, au format de `liturgy-expected-counts.json` (sans texte), écrits dans le dossier
 * des rapports à chaque jugement. La CI les montre dans son journal quand la comparaison échoue :
 * c'est ainsi qu'on met à jour les nombres quand la référence est une autre plateforme que celle du
 * poste (ADR 0008, section 8.9).
 */
export const MEASURED_LITURGY_COUNTS_FILE_NAME = 'liturgy-expected-counts.measured.json';
