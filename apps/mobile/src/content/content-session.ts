/** Vie de la base de contenu dans l'app (`install-session.ts`). Les tests des écrans remplacent ce module. */
import type { OpenContent } from './content-state.ts';
import type { InstallPorts } from './install-content.ts';
import { createInstallSession, type InstallSession } from './install-session.ts';

export type ContentSession = InstallSession<OpenContent>;

/** Crée la session, et ouvre la base si elle est installée. */
export function createContentSession(ports: InstallPorts): ContentSession {
  return createInstallSession(ports);
}
