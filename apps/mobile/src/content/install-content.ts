/**
 * Installation de la base de contenu : reçue, contrôlée, puis nommée.
 *
 * Le nom final, `contenu-<MD5>.db`, n'est donné qu'après le contrôle du MD5 : une base qui le porte est
 * complète, sans registre à tenir d'accord. Une coupure ne laisse qu'un `.partiel`, effacé à la reprise.
 * Une autre `contenu-*.db` est une version précédente : elle sert si la nouvelle ne s'installe pas, et ne
 * s'efface qu'une fois la nouvelle ouverte.
 *
 * Module pur : fichiers, actif et SQLite arrivent en argument (`device-ports.ts` dans l'app).
 */
import type { InstallFailure, OpenContent } from './content-state.ts';

/** Dossier des bases, dans les documents de l'app. Les noms sont simples, jamais des chemins. */
export type ContentFolder = {
  /** Crée le dossier s'il manque. */
  prepare(): void;
  /** Noms des fichiers ; vide si le dossier manque. */
  list(): readonly string[];
  /** Taille en octets, ou `null` si le fichier manque. */
  size(name: string): number | null;
  /** Premiers octets du fichier. */
  readStart(name: string, length: number): Uint8Array;
  /** MD5 en hexadécimal, minuscules. */
  digest(name: string): Promise<string>;
  rename(from: string, to: string): void;
  remove(name: string): void;
  freeBytes(): number;
};

/** Base livrée avec l'app. Elle passe par le cache du téléphone avant d'entrer dans le dossier. */
export type EmbeddedContent = {
  readonly md5: string;
  /** Amène la base dans le cache. */
  fetch(): Promise<void>;
  /** Ce que le cache contient déjà, ou `null`. */
  received(): { readonly bytes: number; readonly start: Uint8Array } | null;
  /** Déplace la base du cache vers le dossier, sous ce nom. */
  moveTo(name: string): Promise<void>;
  /** Efface ce qui reste dans le cache. */
  discard(): void;
};

/** Ce dont l'installation a besoin. */
export type InstallPorts = {
  readonly folder: ContentFolder;
  readonly embedded: EmbeddedContent;
  /** Ouvre une base du dossier. Elle doit exister : SQLite créerait sinon une base vide. */
  open(name: string): OpenContent;
};

/** Suivi : octets reçus, et total dès qu'il est connu. */
export type ProgressListener = (receivedBytes: number, totalBytes: number | null) => void;

/** Longueur de l'en-tête d'une base SQLite. */
export const SQLITE_HEADER_BYTES = 100;

/** Place exigée : la base (19 Mo), l'index de recherche (2 Mo), et de la marge. */
const REQUIRED_BYTES = 30_000_000;
/** En dessous, un échec d'écriture vient du manque de place : les messages d'Android varient trop. */
const NEARLY_FULL_BYTES = 5_000_000;
const MEGABYTE = 1_000_000;
const PROGRESS_INTERVAL_MS = 100;
const PARTIAL_SUFFIX = '.partiel';
/** Fichiers posés par ce module : le ménage du dossier n'en efface pas d'autre. */
const CONTENT_FILE_PATTERN = /^contenu-[0-9a-f]{32}\.db(\.partiel)?$/;

/** Échec dont la cause est connue ; les autres se classent dans `describeFailure`. */
class InstallError extends Error {
  readonly reason: InstallFailure['reason'];

  constructor(reason: InstallFailure['reason'], message: string) {
    super(message);
    this.name = 'InstallError';
    this.reason = reason;
  }
}

/** Nom final d'une base. */
export function makeContentFileName(md5: string): string {
  return `contenu-${md5}.db`;
}

/**
 * Taille d'une base SQLite d'après son en-tête (taille d'une page, nombre de pages), ou `null` si ce n'en
 * est pas un. Elle donne le total dès les premiers octets, et trahit un fichier tronqué.
 */
export function readDatabaseSize(start: Uint8Array): number | null {
  if (start.length < SQLITE_HEADER_BYTES) return null;
  if (String.fromCharCode(...start.subarray(0, 15)) !== 'SQLite format 3') return null;
  const header = new DataView(start.buffer, start.byteOffset, start.byteLength);
  const pageSize = header.getUint16(16);
  // 65 536 ne tient pas sur deux octets : SQLite l'écrit « 1 ».
  return (pageSize === 1 ? 65_536 : pageSize) * header.getUint32(28);
}

/** Vrai si le fichier a la taille que dit son en-tête. */
function isComplete(folder: ContentFolder, name: string): boolean {
  const size = folder.size(name);
  return size !== null && size === readDatabaseSize(folder.readStart(name, SQLITE_HEADER_BYTES));
}

function openIfPossible({ folder, open }: InstallPorts, name: string): OpenContent | null {
  try {
    return isComplete(folder, name) ? open(name) : null;
  } catch {
    return null;
  }
}

/**
 * Ouvre la base livrée avec l'app si elle est déjà installée. Synchrone, pour le premier rendu.
 * @returns `null` si elle manque ou ne s'ouvre pas : `installContent` reprend tout, et dit pourquoi.
 */
export function openInstalledContent(ports: InstallPorts): OpenContent | null {
  return openIfPossible(ports, makeContentFileName(ports.embedded.md5));
}

/** Autres bases du dossier, donc versions précédentes. */
function listPreviousVersions({ folder, embedded }: InstallPorts): string[] {
  const current = makeContentFileName(embedded.md5);
  return folder
    .list()
    .filter((name) => CONTENT_FILE_PATTERN.test(name) && !name.endsWith(PARTIAL_SUFFIX) && name !== current);
}

/** Ouvre une version précédente encore lisible par ce code, ou rend `null`. */
export function openPreviousVersion(ports: InstallPorts): OpenContent | null {
  for (const name of listPreviousVersions(ports)) {
    const content = openIfPossible(ports, name);
    if (content !== null) return content;
  }
  return null;
}

/** Efface les versions précédentes. À n'appeler qu'une fois la base livrée ouverte. */
export function removePreviousVersions(ports: InstallPorts): void {
  for (const name of listPreviousVersions(ports)) ports.folder.remove(name);
}

function removePartialFiles(folder: ContentFolder): void {
  for (const name of folder.list()) {
    if (CONTENT_FILE_PATTERN.test(name) && name.endsWith(PARTIAL_SUFFIX)) folder.remove(name);
  }
}

/** Ce que le cache a déjà reçu occupe la place demandée : une reprise ne doit pas la compter deux fois. */
function assertEnoughSpace({ folder, embedded }: InstallPorts): void {
  if (folder.freeBytes() + (embedded.received()?.bytes ?? 0) < REQUIRED_BYTES) {
    throw new InstallError('no-space', 'Place insuffisante avant la copie.');
  }
}

async function fetchWithProgress(embedded: EmbeddedContent, onProgress: ProgressListener): Promise<void> {
  const report = () => {
    const received = embedded.received();
    if (received !== null) onProgress(received.bytes, readDatabaseSize(received.start));
  };
  const timer = setInterval(report, PROGRESS_INTERVAL_MS);
  try {
    await embedded.fetch();
  } finally {
    clearInterval(timer);
  }
  report();
}

/** Reçoit la base sous un nom provisoire, la contrôle, puis lui donne son nom. */
async function receiveContent(ports: InstallPorts, name: string, onProgress: ProgressListener) {
  const { folder, embedded } = ports;
  if (folder.size(name) !== null) folder.remove(name);
  assertEnoughSpace(ports);
  await fetchWithProgress(embedded, onProgress);
  const partialName = name + PARTIAL_SUFFIX;
  await embedded.moveTo(partialName);
  const md5 = await folder.digest(partialName);
  if (md5 !== embedded.md5) throw new InstallError('damaged', `MD5 du fichier reçu : ${md5}.`);
  folder.rename(partialName, name);
}

/** Messages d'une erreur et de ses causes. */
function listMessages(error: unknown): string[] {
  if (!(error instanceof Error)) return [String(error)];
  return error.cause === undefined ? [error.message] : [error.message, ...listMessages(error.cause)];
}

/** Rend la place prise par un essai manqué. Un ménage raté ne doit pas cacher la première erreur. */
function discardAttempt({ folder, embedded }: InstallPorts): void {
  try {
    embedded.discard();
    removePartialFiles(folder);
  } catch {
    // Le prochain essai commence par le même ménage.
  }
}

function describeFailure(error: unknown, ports: InstallPorts): InstallFailure {
  const isFull = ports.folder.freeBytes() < NEARLY_FULL_BYTES;
  const reason = error instanceof InstallError ? error.reason : isFull ? 'no-space' : 'unreadable';
  discardAttempt(ports);
  const freeBytes = ports.folder.freeBytes();
  const detail = [
    `Échec : ${reason}`,
    ...listMessages(error),
    `Base livrée : ${ports.embedded.md5}`,
    `Place libre : ${Math.floor(freeBytes / MEGABYTE)} Mo`,
  ].join('\n');
  if (reason !== 'no-space') return { reason, detail };
  return {
    reason,
    detail,
    missingMegabytes: Math.max(1, Math.ceil((REQUIRED_BYTES - freeBytes) / MEGABYTE)),
  };
}

/** Base ouverte, ou raison de l'échec. */
export type InstallOutcome =
  | { readonly content: OpenContent; readonly failure: null }
  | { readonly content: null; readonly failure: InstallFailure };

/**
 * Installe la base livrée avec l'app, si elle manque ou si elle est abîmée, puis l'ouvre.
 * Ne lève pas d'erreur, et ne touche pas aux versions précédentes.
 */
export async function installContent(
  ports: InstallPorts,
  onProgress: ProgressListener,
): Promise<InstallOutcome> {
  const { folder, embedded } = ports;
  const name = makeContentFileName(embedded.md5);
  try {
    folder.prepare();
    removePartialFiles(folder);
    // Le MD5, et pas seulement la taille : on n'arrive ici que si la base manque ou ne s'est pas ouverte.
    const isIntact = folder.size(name) !== null && (await folder.digest(name)) === embedded.md5;
    if (!isIntact) await receiveContent(ports, name, onProgress);
    return { content: ports.open(name), failure: null };
  } catch (error) {
    return { content: null, failure: describeFailure(error, ports) };
  }
}
