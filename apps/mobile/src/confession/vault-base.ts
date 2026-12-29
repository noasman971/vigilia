/**
 * Base du coffre (ADR 0013, section 5.4) : `vault.db`, une table, une ligne. Pur : la connexion a la forme de celle
 * d'`expo-sqlite`, et les tests en donnent une de Node.
 *
 * La connexion s'ouvre et se ferme à chaque fois : `expo-sqlite` refuse d'effacer une base ouverte, et une transaction
 * coupée s'annule en fermant.
 */
import { VaultFault, type VaultBase, type VaultCode, type VaultRow } from './vault-port.ts';

export type VaultConnection = {
  execSync(sql: string): void;
  runSync(sql: string, parameters: (number | Uint8Array | null)[]): unknown;
  getAllSync<T>(sql: string): T[];
  closeSync(): void;
};

export type VaultFile = {
  /**
   * Vrai si `vault.db` existe. Ouvrir la base la créerait : or rien ne doit exister avant la première note.
   * Le téléphone répond « non » aussi quand il n'a pas pu regarder : ce « non » ne suffit jamais pour créer une clé.
   */
  exists(): boolean;
  open(): VaultConnection;
  /** Ôte le dossier du coffre, et tout ce qu'il contient. */
  remove(): void;
  isGone(): boolean;
};

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS vault (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  format INTEGER NOT NULL,
  wrapped_key BLOB,
  box BLOB NOT NULL
) STRICT`;
const HAS_TABLE = "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'vault'";

/**
 * `SQLITE_CORRUPT` et `SQLITE_NOTADB`, dans les mots d'`expo-sqlite` : le fichier ne se lira plus. `execSync` ne donne pas de
 * numéro ; une lecture, si, et tout travail sur la base commence par en faire une.
 */
const BROKEN_FILE = /\bError code (?:11|26):/u;

/** Fait un travail sur la base, et la ferme toujours. L'erreur d'origine s'oublie. */
function withConnection<T>(file: VaultFile, code: VaultCode, work: (connection: VaultConnection) => T): T {
  let connection: VaultConnection | null = null;
  try {
    connection = file.open();
    return work(connection);
  } catch (error) {
    throw new VaultFault(BROKEN_FILE.test(String(error)) ? 'BASE_BROKEN' : code);
  } finally {
    try {
      connection?.closeSync();
    } catch {
      // Ce qui est écrit l'est déjà.
    }
  }
}

type StoredRow = {
  readonly format: number;
  readonly wrapped_key: Uint8Array | null;
  readonly box: Uint8Array;
};

const hasTable = (connection: VaultConnection): boolean => connection.getAllSync(HAS_TABLE).length > 0;

const readRow = (file: VaultFile): VaultRow | null =>
  withConnection(file, 'BASE_UNREAD', (connection) => {
    // Première écriture coupée : le fichier existe, sans table ou sans ligne.
    if (!hasTable(connection)) return null;
    const [row] = connection.getAllSync<StoredRow>('SELECT format, wrapped_key, box FROM vault WHERE id = 1');
    return row === undefined ? null : { format: row.format, wrappedKey: row.wrapped_key, box: row.box };
  });

/** Un format suivant garde cette table et sa colonne `format` : c'est à elles que cette version le reconnaît. */
export const createVaultBase = (file: VaultFile): VaultBase => ({
  read: () => (file.exists() ? readRow(file) : null),
  hasRow: () => readRow(file) !== null,
  write({ format, wrappedKey, box }) {
    withConnection(file, 'BASE_UNWRITTEN', (connection) => {
      // Le fichier rend la place d'une page raccourcie : sinon sa taille dirait la plus longue jamais écrite. SQLite ne
      // l'accepte qu'avant la première table, et le garde. Le redire ajouterait une écriture à chaque note.
      if (!hasTable(connection)) connection.execSync('PRAGMA auto_vacuum = FULL');
      // Sans lui, SQLite laisse l'ancien bloc dans le fichier. Un réglage de la connexion : à reposer à chaque fois.
      connection.execSync('PRAGMA secure_delete = ON');
      connection.execSync('BEGIN IMMEDIATE');
      connection.execSync(CREATE_TABLE);
      connection.runSync('INSERT OR REPLACE INTO vault (id, format, wrapped_key, box) VALUES (1, ?, ?, ?)', [
        format,
        wrappedKey,
        box,
      ]);
      connection.execSync('COMMIT');
    });
  },
  remove() {
    file.remove();
    if (!file.isGone()) throw new VaultFault('BASE_UNWRITTEN');
  },
});
