import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Racine du dépôt, déduite de l'emplacement de ce fichier (packages/content-builder/src). */
export const REPOSITORY_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** Fichier qui épingle le commit de Divinum Officium et les dossiers à récupérer. */
export const DIVINUM_OFFICIUM_CONFIG_PATH = fileURLToPath(
  new URL('../divinum-officium.json', import.meta.url),
);

/** Base privée et son rapport : jamais suivis par Git. Relatif à la racine, au format de Git. */
export const PRIVATE_CONTENT_DIRECTORY = 'content/private/';

/** Base publique et son rapport : jamais suivis par Git. Relatif à la racine, au format de Git. */
export const BUILD_CONTENT_DIRECTORY = 'content/build/';

/** Textes de la bibliothèque admis dans le dépôt, un dossier par source. Relatif à la racine, au format de Git. */
export const VERSIONED_LIBRARY_DIRECTORY = 'content/bibliotheque/';

/** Copie de Divinum Officium et mesures : jamais suivies par Git. Relatif à la racine, au format de Git. */
export const CACHE_DIRECTORY = '.cache/';

/**
 * Chemin relatif à la racine du dépôt, avec « / », pour les messages et les rapports.
 * @param path Chemin absolu.
 * @param repositoryRoot Racine du dépôt ; ce dépôt par défaut.
 * @returns Le chemin relatif, avec « / » même sous Windows.
 */
export function describeRepositoryPath(path: string, repositoryRoot: string = REPOSITORY_ROOT): string {
  return relative(repositoryRoot, path).replace(/\\/g, '/');
}

/** Chemins du contenu pour un dépôt donné. */
export type ContentPaths = {
  /** Racine du dépôt. */
  repositoryRoot: string;
  /** Fiches de sources et manifeste des actifs, versionnés. */
  sourcesDirectory: string;
  /** Base publiable : latin et sources de la liste blanche seulement. Ignorée par Git. */
  publicDatabase: string;
  /** Base de travail avec les textes aux droits non clarifiés. Jamais diffusée ni versionnée. */
  privateDatabase: string;
  /** Bibles et textes de dévotion au statut publiable. Ignorée par Git. */
  publicLibrary: string;
  /** Bibliothèque entière, pour l'essai du propriétaire. Jamais diffusée ni versionnée. */
  privateLibrary: string;
  /** Livres à lire publiables, dans leur base (docs/livres.md). Ignorée par Git. */
  publicBooks: string;
  /** Tous les livres à lire, pour l'essai du propriétaire. Jamais diffusés ni versionnés. */
  privateBooks: string;
  /** Textes de la bibliothèque admis dans le dépôt, un dossier par source : `isVersioned` dans library-sources.ts. */
  versionedLibraryTexts: string;
  /** Autres textes de la bibliothèque, un dossier par source. Ignorés par Git, jamais versionnés (ADR 0016). */
  privateLibraryTexts: string;
  /** Livres que personne n'a transcrits, relus face aux images : un fichier de texte chacun. Ignorés par Git (docs/livres.md). */
  reviewedBooks: string;
  /** Copie partielle de Divinum Officium. Ignorée par Git. */
  divinumOfficiumCache: string;
  /** Lockfile npm : licences des dépendances. */
  npmLockfile: string;
  /** Commit épinglé de Divinum Officium, corpus, dossiers et règles de tri. */
  divinumOfficiumConfig: string;
  /** Exceptions au contrôle de langue, avec leur raison. */
  languageCheckExceptions: string;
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
    publicLibrary: join(repositoryRoot, 'content', 'build', 'bibliotheque.sqlite'),
    privateLibrary: join(repositoryRoot, 'content', 'private', 'bibliotheque.sqlite'),
    publicBooks: join(repositoryRoot, 'content', 'build', 'livres.sqlite'),
    privateBooks: join(repositoryRoot, 'content', 'private', 'livres.sqlite'),
    versionedLibraryTexts: join(repositoryRoot, 'content', 'bibliotheque'),
    privateLibraryTexts: join(repositoryRoot, 'content', 'private', 'bibliotheque'),
    reviewedBooks: join(repositoryRoot, 'content', 'private', 'livres-relus'),
    divinumOfficiumCache: join(repositoryRoot, '.cache', 'divinum-officium'),
    npmLockfile: join(repositoryRoot, 'package-lock.json'),
    divinumOfficiumConfig: join(repositoryRoot, 'packages', 'content-builder', 'divinum-officium.json'),
    languageCheckExceptions: join(
      repositoryRoot,
      'packages',
      'content-builder',
      'language-check-exceptions.json',
    ),
  };
}

/** Chemins du contenu de ce dépôt. */
export const DEFAULT_CONTENT_PATHS = resolveContentPaths(REPOSITORY_ROOT);
