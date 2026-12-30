/** Bases de textes livrées avec l'app, pour l'installation sur ce téléphone. */
import { createDatabasePorts } from '../content/device-database';
import type { InstallPorts } from '../content/install-content';
import type { Library, TextBase } from './library-types';
import { BOOKS_IDENTITY, createOpenLibrary, LIBRARY_IDENTITY } from './open-library';

/**
 * Copies faites par `npm run contenu:app`. Dans un `try`, Metro admet que le fichier manque : une app sans
 * bibliothèque se construit et prie quand même.
 */
function findLibraryAsset(): number | null {
  try {
    const asset: number = require('../../assets/content/bibliotheque.db');
    return asset;
  } catch {
    return null;
  }
}
function findBooksAsset(): number | null {
  try {
    const asset: number = require('../../assets/content/livres.db');
    return asset;
  } catch {
    return null;
  }
}

const DELIVERED = {
  library: { identity: LIBRARY_IDENTITY, find: findLibraryAsset, file: 'bibliotheque.db' },
  books: { identity: BOOKS_IDENTITY, find: findBooksAsset, file: 'livres.db' },
} as const;

/** @throws Si l'app a été construite sans cette base. */
export function createLibraryPorts(base: TextBase): InstallPorts<Library> {
  const { identity, find, file } = DELIVERED[base];
  const asset = find();
  if (asset === null) throw new Error(`L'app a été construite sans bibliothèque (${file}).`);
  return createDatabasePorts({ identity, asset, open: createOpenLibrary });
}
