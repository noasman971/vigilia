/** Base de livres en mémoire, à la forme de celle que l'app reçoit : la recherche y passe par SQLite, comme sur le téléphone. */
import { createOpenLibrary } from '../../src/library/open-library.ts';
import type { Library } from '../../src/library/library-types.ts';
import { createEmptyLibraryDatabase } from '../library/library-database.ts';
import { createNodeConnection } from '../node-connection.ts';

/** @param documents Livres inventés seulement : le dépôt est public. */
export function createBookLibrary(documents: Readonly<Record<string, unknown>>): Library {
  const database = createEmptyLibraryDatabase();
  const insert = database.prepare('INSERT INTO documents VALUES (?, ?)');
  for (const [name, content] of Object.entries(documents)) insert.run(name, JSON.stringify(content));
  return createOpenLibrary(createNodeConnection(database), 'livres inventés');
}
