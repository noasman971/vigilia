/**
 * Vie d'une base livrée avec l'app : ouverte tout de suite si elle est installée, sinon installée, avec la
 * version précédente en secours. Hors de React, pour garder une seule base ouverte et se tester sans lui.
 */
import type { ClosableDatabase, InstallState } from './content-state.ts';
import {
  installContent,
  openInstalledContent,
  openPreviousVersion,
  removePreviousVersions,
  type InstallOutcome,
  type InstallPorts,
} from './install-content.ts';

export type InstallSession<Database> = {
  getState(): InstallState<Database>;
  /** @returns De quoi se désabonner. */
  subscribe(listener: () => void): () => void;
  /** Après le premier rendu : installe la base si elle manque, sinon efface les versions précédentes. */
  start(): Promise<void>;
  /** Contrôle la base, la réinstalle si elle est abîmée, et la rouvre. La base ouverte sert en attendant. */
  retry(): Promise<void>;
};

const WAITING = { status: 'installing', receivedBytes: 0, totalBytes: null } as const;

function createInitialState<Database extends ClosableDatabase>(
  ports: InstallPorts<Database>,
): InstallState<Database> {
  const content = openInstalledContent(ports);
  return content === null ? WAITING : { status: 'ready', content, keptPreviousVersion: false };
}

/** Un ménage manqué n'empêche rien : il se refait au prochain démarrage. */
function cleanUp(ports: InstallPorts<ClosableDatabase>): void {
  try {
    removePreviousVersions(ports);
  } catch (error) {
    console.warn('Ancienne base de textes non effacée.', error);
  }
}

/** État après un essai ; `before` : la base déjà en service. */
function describeOutcome<Database extends ClosableDatabase>(
  ports: InstallPorts<Database>,
  outcome: InstallOutcome<Database>,
  before: Database | null,
): InstallState<Database> {
  if (outcome.failure === null) {
    return { status: 'ready', content: outcome.content, keptPreviousVersion: false };
  }
  const kept = before ?? openPreviousVersion(ports);
  if (kept === null) return { status: 'failed', ...outcome.failure };
  return { status: 'ready', content: kept, keptPreviousVersion: true, detail: outcome.failure.detail };
}

/** Crée la session, et ouvre la base si elle est installée. */
export function createInstallSession<Database extends ClosableDatabase>(
  ports: InstallPorts<Database>,
): InstallSession<Database> {
  let state = createInitialState(ports);
  let isInstalling = false;
  const listeners = new Set<() => void>();
  const publish = (next: InstallState<Database>) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const install = async () => {
    if (isInstalling) return;
    isInstalling = true;
    const before = state.status === 'ready' ? state.content : null;
    if (before === null) publish(WAITING);
    const outcome = await installContent(ports, (receivedBytes, totalBytes) => {
      if (before === null) publish({ status: 'installing', receivedBytes, totalBytes });
    });
    publish(describeOutcome(ports, outcome, before));
    isInstalling = false;
    if (outcome.failure !== null) return;
    // Laisser React passer à la nouvelle base avant de fermer l'ancienne.
    await new Promise((resolve) => setTimeout(resolve, 0));
    before?.close();
    cleanUp(ports);
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async start() {
      if (state.status === 'ready') cleanUp(ports);
      else await install();
    },
    retry: install,
  };
}
