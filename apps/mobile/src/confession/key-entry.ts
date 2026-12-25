/**
 * Entrée de la clé (ADR 0013, section 6) : la clé et le verrou, lus ensemble ou pas du tout. Pur.
 *
 * Elle retient aussi si une sauvegarde de l'iPhone a pu l'emporter. Le trousseau ne sait pas le redire, et une clé récrite
 * hors des sauvegardes reste dans les anciennes : « Personne ne pourra les retrouver » serait alors trop fort.
 */
import { isRecord } from '../preferences/stored-json.ts';
import { KEY_BYTES } from './sealed-box.ts';
import { VaultFault } from './vault-port.ts';

/** « now » : écrite sans code sur le téléphone, une sauvegarde l'emporte. « before » : récrite depuis, hors d'elles. */
export type BackupTrace = 'never' | 'before' | 'now';

export type KeyEntry = {
  readonly key: Uint8Array;
  readonly isLockOn: boolean;
  readonly inBackups: BackupTrace;
};

const FORMAT = 1;
const TRACES: readonly BackupTrace[] = ['never', 'before', 'now'];

export const serializeKeyEntry = ({ key, isLockOn, inBackups }: KeyEntry): string =>
  JSON.stringify({ format: FORMAT, key: btoa(String.fromCharCode(...key)), isLockOn, inBackups });

function readKey(stored: unknown): Uint8Array | null {
  if (typeof stored !== 'string') return null;
  try {
    const key = Uint8Array.from(atob(stored), (character) => character.charCodeAt(0));
    return key.length === KEY_BYTES ? key : null;
  } catch {
    return null;
  }
}

/**
 * @throws {VaultFault} `KEY_FORM` si un champ manque ou ne convient pas. `NEWER_FORMAT` si une version plus récente de l'app
 * l'a écrite.
 */
export function parseKeyEntry(text: string): KeyEntry {
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    throw new VaultFault('KEY_FORM');
  }
  const fields = isRecord(stored) ? stored : {};
  if (typeof fields.format === 'number' && fields.format > FORMAT) throw new VaultFault('NEWER_FORMAT');
  const entry = fields.format === FORMAT ? fields : {};
  const key = readKey(entry.key);
  const inBackups = TRACES.find((trace) => trace === entry.inBackups);
  if (key === null || typeof entry.isLockOn !== 'boolean' || inBackups === undefined) {
    key?.fill(0);
    throw new VaultFault('KEY_FORM');
  }
  return { key, isLockOn: entry.isLockOn, inBackups };
}

/** Lit l'entrée sans garder sa clé : ses octets sont mis à zéro après `look`, qui ne doit pas les rendre. */
export function peekKeyEntry<T>(text: string, look: (entry: KeyEntry) => T): T {
  const entry = parseKeyEntry(text);
  try {
    return look(entry);
  } finally {
    entry.key.fill(0);
  }
}
