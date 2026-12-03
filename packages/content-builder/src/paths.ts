import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Racine du dépôt, déduite de l'emplacement de ce fichier (packages/content-builder/src). */
export const REPOSITORY_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** Fichier qui épingle le commit de Divinum Officium et les dossiers à récupérer. */
export const DIVINUM_OFFICIUM_CONFIG_PATH = fileURLToPath(
  new URL('../divinum-officium.json', import.meta.url),
);

/** Dossiers que Git ne doit jamais suivre, relatifs à la racine, au format de Git. */
export const PRIVATE_CONTENT_DIRECTORY = 'content/private/';
export const BUILD_CONTENT_DIRECTORY = 'content/build/';
export const CACHE_DIRECTORY = '.cache/';

/** Chemins du contenu pour un dépôt donné. */
export type ContentPaths = {
  repositoryRoot: string;
  /** Fiches de sources et manifeste des actifs, versionnés. */
  sourcesDirectory: string;
  /** Base publiable : latin et sources de la liste blanche seulement. Ignorée par Git. */
  publicDatabase: string;
  /** Base de travail avec les textes aux droits non clarifiés. Jamais diffusée ni versionnée. */
  privateDatabase: string;
  /** Copie partielle de Divinum Officium. Ignorée par Git. */
  divinumOfficiumCache: string;
  /** Lockfile npm : licences des dépendances. */
  npmLockfile: string;
};

/**
 * Calcule les chemins du contenu à partir de la racine d'un dépôt.
 * @param repositoryRoot Racine du dépôt (le vrai, ou un dépôt de test).
 */
export function resolveContentPaths(repositoryRoot: string): ContentPaths {
  return {
    repositoryRoot,
    sourcesDirectory: join(repositoryRoot, 'content', 'sources'),
    publicDatabase: join(repositoryRoot, 'content', 'build', 'public.sqlite'),
    privateDatabase: join(repositoryRoot, 'content', 'private', 'prive.sqlite'),
    divinumOfficiumCache: join(repositoryRoot, '.cache', 'divinum-officium'),
    npmLockfile: join(repositoryRoot, 'package-lock.json'),
  };
}

/** Chemins du contenu de ce dépôt. */
export const DEFAULT_CONTENT_PATHS = resolveContentPaths(REPOSITORY_ROOT);
