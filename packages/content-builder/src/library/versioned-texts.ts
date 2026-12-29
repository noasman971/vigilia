/**
 * Textes de la bibliothèque dans le dépôt public (ADR 0016, note du 28 décembre 2026) : ce que « npm run verifier-droits » y
 * admet. Une liste blanche de dossiers (`isVersioned`, library-sources.ts), et pour chacun une fiche au statut publiable.
 */
import { isPublishableRightsStatus, type TextSource } from '@vigilia/content-schema';
import { VERSIONED_LIBRARY_DIRECTORY } from '../paths.ts';
import { LIBRARY_SOURCES } from './library-sources.ts';

/** Dossiers de content/bibliotheque que le propriétaire a admis dans le dépôt. */
export const VERSIONED_SOURCE_IDS: readonly string[] = LIBRARY_SOURCES.filter(
  ({ isVersioned }) => isVersioned,
).map(({ id }) => id);

/** Dans le dossier d'une source : ses textes en JSON, et la mention de sa licence. */
const VERSIONED_FILE_PATTERN = /^([^/]+)\/(?:LICENCE\.md|(?:[^/]+\/)*[^/]+\.json)$/u;

/**
 * Source admise à qui appartient un fichier du dépôt.
 * @param file Chemin relatif à la racine, avec « / ».
 * @returns Son identifiant, ou `null` : autre dossier, autre source, ou autre sorte de fichier.
 */
export function findVersionedSource(file: string): string | null {
  if (!file.startsWith(VERSIONED_LIBRARY_DIRECTORY)) return null;
  const id = VERSIONED_FILE_PATTERN.exec(file.slice(VERSIONED_LIBRARY_DIRECTORY.length))?.[1];
  return id !== undefined && VERSIONED_SOURCE_IDS.includes(id) ? id : null;
}

/**
 * Chaque source dont le dépôt porte des textes a une fiche valide, au statut publiable.
 * @param files Fichiers suivis ou ajoutables par Git.
 * @param sources Fiches valides de content/sources.
 * @returns Un problème par source, et non par fichier : une Bible en a cent.
 */
export function checkVersionedTexts(files: readonly string[], sources: readonly TextSource[]): string[] {
  const present = new Set(files.map(findVersionedSource).filter((id) => id !== null));
  return [...present].flatMap((id) => {
    const directory = `${VERSIONED_LIBRARY_DIRECTORY}${id}/`;
    const sheet = sources.find((source) => source.id === id);
    if (sheet === undefined) {
      return [`${directory} : textes dans le dépôt sans fiche valide (content/sources/${id}.json).`];
    }
    if (isPublishableRightsStatus(sheet.rightsStatus)) return [];
    return [
      `${directory} : textes dans le dépôt, fiche au statut « ${sheet.rightsStatus} » : non publiable. Les ranger dans content/private/bibliotheque.`,
    ];
  });
}
