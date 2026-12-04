import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPOSITORY_ROOT } from '@vigilia/content-builder';

// Une seule fonction pour tout le dépôt : celle de @vigilia/content-builder.
export { describeRepositoryPath } from '@vigilia/content-builder';

/** Script Perl qui interroge le moteur de Divinum Officium. */
export const DUMP_SECTIONS_SCRIPT_PATH = fileURLToPath(new URL('../perl/dump-sections.pl', import.meta.url));

/** Classement des écarts, versionné (ADR 0007, section 6.5). */
export const CLASSIFICATIONS_PATH = fileURLToPath(new URL('../classifications.json', import.meta.url));

/** Nombres attendus de la comparaison, versionnés (`src/expected-counts.ts`). */
export const EXPECTED_COUNTS_PATH = fileURLToPath(new URL('../expected-counts.json', import.meta.url));

/** Dossier des mesures, ignoré par Git : les rapports contiennent des textes. */
export const REFERENCE_CACHE_DIRECTORY = join(REPOSITORY_ROOT, '.cache', 'reference');

/** Rapports de la comparaison avec Divinum Officium. */
export const DEFAULT_FIDELITY_OUTPUT_DIRECTORY = join(REFERENCE_CACHE_DIRECTORY, 'fidelity');

/** Rapports de la non-régression. */
export const DEFAULT_NON_REGRESSION_OUTPUT_DIRECTORY = join(REFERENCE_CACHE_DIRECTORY, 'non-regression');

/** Base publique de la phase 0, gardée pour comparer. Ne jamais la supprimer. */
export const PHASE_0_PUBLIC_DATABASE_PATH = join(REFERENCE_CACHE_DIRECTORY, 'public-phase-0.sqlite');

/**
 * Résout un chemin donné en option. npm lance les scripts depuis le dossier du paquet : un chemin
 * relatif part donc de la racine du dépôt, pas du dossier courant.
 * @param value Chemin tapé par l'utilisateur.
 */
export function resolveRepositoryPath(value: string): string {
  return resolve(REPOSITORY_ROOT, value);
}
