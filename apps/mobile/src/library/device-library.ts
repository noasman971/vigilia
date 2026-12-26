/** Bibliothèque livrée avec l'app, pour l'installation sur ce téléphone. */
import { createDatabasePorts } from '../content/device-database';
import type { DatabaseIdentity, InstallPorts } from '../content/install-content';
import type { Library } from './library-types';
import { createOpenLibrary } from './open-library';

/** 23 Mo, et de la marge. */
const LIBRARY_IDENTITY: DatabaseIdentity = { prefix: 'bibliotheque', requiredBytes: 35_000_000 };

/**
 * Copie faite par `npm run contenu:app`. Dans un `try`, Metro admet que le fichier manque : une app sans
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

/** @throws Si l'app a été construite sans bibliothèque. */
export function createLibraryPorts(): InstallPorts<Library> {
  const asset = findLibraryAsset();
  if (asset === null) throw new Error("L'app a été construite sans bibliothèque (bibliotheque.db).");
  return createDatabasePorts({ identity: LIBRARY_IDENTITY, asset, open: createOpenLibrary });
}
