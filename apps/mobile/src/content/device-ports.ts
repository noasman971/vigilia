/** Base de contenu livrée avec l'app, pour l'installation. Les tests des écrans remplacent ce module. */
import { createDatabasePorts } from './device-database';
import { CONTENT_IDENTITY, type InstallPorts } from './install-content';
import { createOpenContent } from './open-content';

/** Copie faite par `npm run contenu:app`. */
const CONTENT_ASSET: number = require('../../assets/content/contenu.db');

/** Accès de l'app au téléphone, pour l'installation de la base. */
export function createDevicePorts(): InstallPorts {
  return createDatabasePorts({ identity: CONTENT_IDENTITY, asset: CONTENT_ASSET, open: createOpenContent });
}
