/** Téléphone simulé du coffre : un vrai SQLite et un vrai AES-GCM, ceux de Node, et un trousseau qu'on peut faire échouer. */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { VaultCipher } from '../../src/confession/sealed-box.ts';
import { createSecureStoreKeeper, type SecureStore } from '../../src/confession/secure-store-keeper.ts';
import { createVaultBase, type VaultConnection, type VaultFile } from '../../src/confession/vault-base.ts';
import { NOTEBOOK_CONTENT } from '../../src/confession/notebook.ts';
import type { KeyKeeper, VaultContent } from '../../src/confession/vault-port.ts';
import { createVault } from '../../src/confession/vault.ts';
import { nodeCipher } from './node-cipher.ts';

/** Erreur du téléphone qui en dirait trop : rien d'elle ne doit sortir du coffre. */
export const LEAK = 'FUITE-DU-TELEPHONE';
export const phoneError = () => new Error(LEAK);

/** Les mots d'`expo-sqlite` : « Error code 26: file is not a database », ou sans numéro si `execSync` échoue. */
export const sqliteError = (code: number | null, cause?: unknown) =>
  new Error(
    `Call to function 'NativeDatabase' has been rejected.\n→ Caused by: ${code === null ? '' : `Error code ${code}: `}${LEAK}`,
    { cause },
  );
function likeExpo<T>(work: () => T, isCodeKnown: boolean): T {
  try {
    return work();
  } catch (error) {
    throw sqliteError(isCodeKnown ? ((error as { errcode?: number }).errcode ?? 0) : null, error);
  }
}

const toRow = (row: object) =>
  Object.fromEntries(
    Object.entries(row).map(([name, value]) => [
      name,
      value instanceof Uint8Array ? new Uint8Array(value) : (value as unknown),
    ]),
  );

/** `vault.db` dans un dossier provisoire, par `node:sqlite`. */
export function createTemporaryFile() {
  const root = mkdtempSync(join(tmpdir(), 'vigilia-coffre-'));
  const directory = join(root, 'vault');
  const path = join(directory, 'vault.db');
  const failing = {
    /** Requête qui échoue : la première qui contient ces mots. */
    sql: null as string | null,
    error: phoneError,
    /** Le téléphone ne peut pas regarder le fichier : il répond alors qu'il n'existe pas. */
    hidesFile: false,
    /** Le dossier ne s'efface pas. */
    keepsFile: false,
  };
  let openCount = 0;
  const run = <T>(sql: string, work: () => T, isCodeKnown = true): T => {
    if (failing.sql !== null && sql.includes(failing.sql)) throw failing.error();
    return likeExpo(work, isCodeKnown);
  };
  const file: VaultFile = {
    exists: () => !failing.hidesFile && existsSync(path),
    remove() {
      if (!failing.keepsFile) rmSync(directory, { recursive: true, force: true });
    },
    isGone: () => !existsSync(directory),
    open(): VaultConnection {
      if (failing.sql === 'open') throw phoneError();
      mkdirSync(directory, { recursive: true });
      const database = new DatabaseSync(path);
      openCount += 1;
      return {
        execSync: (sql) => run(sql, () => database.exec(sql), false),
        runSync: (sql, parameters) => run(sql, () => database.prepare(sql).run(...parameters)),
        getAllSync: <T>(sql: string) => run(sql, () => database.prepare(sql).all().map(toRow) as T[]),
        closeSync() {
          openCount -= 1;
          database.close();
          if (failing.sql === 'close') throw phoneError();
        },
      };
    },
  };
  return {
    file,
    path,
    directory,
    failing,
    countOpen: () => openCount,
    /** Fichiers du coffre, ou `null` si son dossier n'existe pas. */
    list: () => (existsSync(directory) ? readdirSync(directory).sort() : null),
    bytes: () => (existsSync(path) ? readFileSync(path) : null),
    /** Le bloc ne s'ouvre plus. */
    damageBox() {
      const database = new DatabaseSync(path);
      database.exec('UPDATE vault SET box = zeroblob(length(box))');
      database.close();
    },
    /** Le fichier n'est plus une base. */
    damageFile: () => writeFileSync(path, Buffer.alloc(8_192, 7)),
    remove: () => rmSync(root, { recursive: true, force: true }),
  };
}

/** Trousseau simulé : ce qui est gardé, avec quelle classe d'accès, et de quoi le faire échouer ou se taire. */
export function createFakeSecureStore() {
  const kept = new Map<string, { value: string; keychainAccessible: number }>();
  const state = {
    readFails: false,
    writeFails: false,
    /** Écrit autre chose que ce qu'on lui donne. */
    writesWrong: false,
    replacesWrites: null as string | null,
    /** Répond « fait » sans rien garder. */
    forgetsWrites: false,
    hasPhoneCode: true,
    deleteFails: false,
    /** Répond « fait » sans rien ôter. */
    ignoresDeletes: false,
    /** Une réponse attend cette promesse. */
    gate: Promise.resolve() as Promise<unknown>,
    /** La réponse à une écriture attend celle-ci : l'entrée est déjà écrite. */
    writeGate: Promise.resolve() as Promise<unknown>,
    reads: 0,
    accesses: [] as number[],
  };
  const store: SecureStore = {
    WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: 3,
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
    async getItemAsync(name) {
      state.reads += 1;
      await state.gate;
      if (state.readFails) throw phoneError();
      return kept.get(name)?.value ?? null;
    },
    async setItemAsync(name, value, { keychainAccessible }) {
      await state.gate;
      // Comme iOS : cette classe n'existe pas sur un téléphone sans code.
      if (state.writeFails || (keychainAccessible === 3 && !state.hasPhoneCode)) throw phoneError();
      state.accesses.push(keychainAccessible);
      if (!state.forgetsWrites)
        kept.set(name, {
          value: state.replacesWrites ?? (state.writesWrong ? `${value} ` : value),
          keychainAccessible,
        });
      await state.writeGate;
    },
    async deleteItemAsync(name) {
      await state.gate;
      if (state.deleteFails) throw phoneError();
      if (!state.ignoresDeletes) kept.delete(name);
    },
  };
  return { store, kept, state };
}

export type FakePhone = ReturnType<typeof createFakePhone>;

/** @param makeKeeper Autre gardien, à la place du trousseau. */
export function createFakePhone(cipher: VaultCipher = nodeCipher, makeKeeper?: () => KeyKeeper) {
  const file = createTemporaryFile();
  const secure = createFakeSecureStore();
  const keeper =
    makeKeeper?.() ??
    createSecureStoreKeeper(secure.store, 'ios', async () => {
      if (secure.state.readFails) throw phoneError();
      return secure.state.hasPhoneCode;
    });
  return {
    ...file,
    ...secure,
    keeper,
    /** Un coffre neuf sur le même téléphone : l'app relancée. */
    start: (others: { cipher?: VaultCipher; keeper?: KeyKeeper } = {}) =>
      createVault({
        protection: 'phoneKey',
        content: NOTEBOOK_CONTENT,
        cipher,
        keeper,
        base: createVaultBase(file.file),
        ...others,
      }),
    /** Le même, pour un autre contenu que la page de notes. */
    startWith: <Content>(content: VaultContent<Content>) =>
      createVault({ protection: 'phoneKey', content, cipher, keeper, base: createVaultBase(file.file) }),
    /** Tout ce que le téléphone garde du coffre, pour vérifier que rien n'a bougé. */
    snapshot: () => ({
      key: JSON.stringify([...secure.kept]),
      base: file.bytes()?.toString('base64') ?? null,
    }),
  };
}
