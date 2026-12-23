/**
 * Ouverture de la base dans Node, pour `cli.ts` (`@vigilia/content-reader/node`) : base par défaut
 * `content/build/public.sqlite` du dépôt, ou chemin de `--db` lu depuis le dossier de l'appelant.
 * Seul fichier de `src` qui lit un fichier ; `runCommandLine` le reçoit par injection.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import type { CommandEnvironment, OpenedEngineData } from './command-line.ts';

/** Base publique du dépôt (ADR 0008, section 9), quel que soit le dossier courant. */
export const DEFAULT_DATABASE_PATH = fileURLToPath(
  new URL('../../../content/build/public.sqlite', import.meta.url),
);

/**
 * Ouvre une base en lecture seule, contrôle sa version et lit l'instantané du calendrier.
 * @param path Chemin du fichier SQLite.
 * @throws ContentDatabaseError `missing`, `wrong-schema-version`, `busy` ou `corrupt`.
 */
export function openEngineData(path: string): OpenedEngineData {
  const database = openContentDatabase(path);
  try {
    const data = readCalendarData(database.rows);
    return { data, texts: createTextLookup(database.rows), close: () => database.close() };
  } catch (error) {
    database.close();
    throw error;
  }
}

/**
 * Hôte Node de la ligne de commande.
 * @param workingDirectory Dossier d'où se lit un chemin relatif de `--db` (celui de l'appelant).
 */
export function createNodeEnvironment(workingDirectory: string): CommandEnvironment {
  return {
    openEngineData: (databasePath) =>
      openEngineData(databasePath === null ? DEFAULT_DATABASE_PATH : resolve(workingDirectory, databasePath)),
  };
}
