/**
 * Ouverture d'une base de contenu par une API synchrone à la façon d'`expo-sqlite`.
 *
 * Module pur : la connexion arrive ouverte. Les tests en donnent une de `node:sqlite`.
 */
import {
  checkContentSchema,
  createTextLookup,
  openCalendarData,
  readSchemaVersion,
} from '@vigilia/content-reader';
import type { OpenContent } from './content-state.ts';
import { openReadOnlyRows, type ContentConnection } from './read-only-rows.ts';

export type { ContentConnection } from './read-only-rows.ts';

/**
 * Contrôle la base, puis lit son calendrier. Les en-têtes des fichiers se lisent à la demande : les lire tous ferait
 * attendre la première image. La connexion est fermée si la base est refusée.
 * @param name Nom de la base, pour les messages.
 * @throws {ContentDatabaseError} Autre version du schéma, ou base illisible.
 */
export function createOpenContent(connection: ContentConnection, name: string): OpenContent {
  const close = () => connection.closeSync();
  try {
    const rows = openReadOnlyRows(connection);
    checkContentSchema(rows, readSchemaVersion(rows), name);
    const data = openCalendarData(rows);
    return { rows, data, texts: createTextLookup(rows), fingerprint: data.contentFingerprint, close };
  } catch (error) {
    close();
    throw error;
  }
}
