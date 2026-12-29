// `vault.db`, avec un vrai SQLite : une ligne, remplacée en entier ou pas du tout, et rien de l'ancienne dans le fichier.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createVaultBase } from '../../src/confession/vault-base.ts';
import type { VaultRow } from '../../src/confession/vault-port.ts';
import { createTemporaryFile, LEAK, sqliteError } from './fake-phone.ts';

let phone: ReturnType<typeof createTemporaryFile>;
beforeEach(() => void (phone = createTemporaryFile()));
afterEach(() => {
  expect(phone.countOpen()).toBe(0);
  phone.remove();
});

const makeRow = (wrappedKey: Uint8Array | null = null): VaultRow => ({
  format: 1,
  wrappedKey,
  box: new Uint8Array(randomBytes(3 * 4_096 + 28)),
});
const fault = (code: string) => expect.objectContaining({ name: 'VaultFault', code, message: code });

test('rien n’est écrit : ni ligne, ni fichier, ni dossier', () => {
  expect(createVaultBase(phone.file).read()).toBeNull();
  expect(phone.list()).toBeNull();
});

test('une ligne, relue telle quelle ; la suivante la remplace', () => {
  const base = createVaultBase(phone.file);
  const first = makeRow();
  base.write(first);
  expect(base.read()).toEqual(first);
  const second = makeRow(new Uint8Array(randomBytes(60)));
  base.write(second);
  expect(base.read()).toEqual(second);
  const database = new DatabaseSync(phone.path);
  expect(database.prepare('SELECT id, format FROM vault').all()).toEqual([{ id: 1, format: 1 }]);
  database.close();
  expect(phone.list()).toEqual(['vault.db']);
});

test('l’ancien bloc et l’ancienne clé emballée ne restent pas dans le fichier', () => {
  const base = createVaultBase(phone.file);
  const old = makeRow(new Uint8Array(randomBytes(60)));
  base.write(old);
  // Témoin : on sait les y trouver.
  const pieces = [old.box.slice(100, 132), old.box.slice(9_000, 9_032), old.wrappedKey?.slice(0, 32)];
  const countFound = () => pieces.filter((piece) => phone.bytes()?.includes(Buffer.from(piece ?? []))).length;
  expect(countFound()).toBe(3);
  base.write({ format: 1, wrappedKey: null, box: new Uint8Array(4_124) });
  expect(countFound()).toBe(0);
});

test('une page raccourcie rend sa place : la taille du fichier ne garde pas celle de la plus longue', () => {
  const base = createVaultBase(phone.file);
  const writePages = (count: number) => {
    base.write({ format: 1, wrappedKey: null, box: new Uint8Array(randomBytes(count * 4_096 + 28)) });
    return phone.bytes()?.length ?? 0;
  };
  const [short, long, shortAgain] = [writePages(1), writePages(16), writePages(1)];
  // Témoin : la taille suit bien ce qu'on écrit.
  expect(long).toBeGreaterThan(short + 14 * 4_096);
  expect(shortAgain).toBe(short);
  expect(writePages(1)).toBe(short);
});

test('une note n’écrit qu’une fois sur le disque : le compteur de SQLite, en tête du fichier, avance d’un pas', () => {
  const base = createVaultBase(phone.file);
  const countWrites = () => {
    base.write(makeRow());
    return phone.bytes()?.readUInt32BE(24) ?? 0;
  };
  const first = countWrites();
  expect([countWrites(), countWrites()]).toEqual([first + 1, first + 2]);
});

describe('« une ligne est-elle là ? », avant de tirer une clé', () => {
  test('le fichier se lit pour de bon, même si le téléphone dit qu’il n’existe pas', () => {
    const base = createVaultBase(phone.file);
    expect(base.hasRow()).toBe(false);
    base.write(makeRow());
    phone.failing.hidesFile = true;
    expect(base.read()).toBeNull();
    expect(base.hasRow()).toBe(true);
  });

  test('une panne n’est pas une absence', () => {
    phone.failing.sql = 'open';
    expect(() => createVaultBase(phone.file).hasRow()).toThrow(fault('BASE_UNREAD'));
  });
});

describe('pannes', () => {
  // Occupé, disque en erreur, disque plein, ne s'ouvre pas ; et des numéros qui ressemblent à ceux d'un fichier abîmé.
  test.each([5, 10, 13, 14, 1, 111, 126, 260])(
    'à la lecture, « Error code %i » : passager, et n’amène jamais à effacer',
    (code) => {
      const base = createVaultBase(phone.file);
      base.write(makeRow());
      Object.assign(phone.failing, { sql: 'FROM vault', error: () => sqliteError(code) });
      expect(() => base.read()).toThrow(fault('BASE_UNREAD'));
    },
  );

  test.each([11, 26])('à la lecture, « Error code %i » : le fichier est abîmé', (code) => {
    const base = createVaultBase(phone.file);
    base.write(makeRow());
    Object.assign(phone.failing, { sql: 'FROM vault', error: () => sqliteError(code) });
    expect(() => base.read()).toThrow(fault('BASE_BROKEN'));
  });

  test.each(['open', 'sqlite_master', 'secure_delete', 'BEGIN', 'CREATE TABLE', 'INSERT', 'COMMIT'])(
    'à l’écriture, sur « %s » : l’ancienne ligne reste, et la suivante passe',
    (step) => {
      const base = createVaultBase(phone.file);
      const old = makeRow();
      base.write(old);
      phone.failing.sql = step;
      expect(() => base.write(makeRow())).toThrow(fault('BASE_UNWRITTEN'));
      phone.failing.sql = null;
      expect(base.read()).toEqual(old);
      expect(phone.list()).toEqual(['vault.db']);
      const next = makeRow();
      base.write(next);
      expect(base.read()).toEqual(next);
    },
  );

  test.each(['auto_vacuum', 'secure_delete', 'BEGIN', 'CREATE TABLE', 'INSERT', 'COMMIT'])(
    'à la toute première écriture, sur « %s » : rien n’est gardé, et cela se lit comme rien',
    (step) => {
      const base = createVaultBase(phone.file);
      phone.failing.sql = step;
      expect(() => base.write(makeRow())).toThrow(fault('BASE_UNWRITTEN'));
      phone.failing.sql = null;
      expect(base.read()).toBeNull();
    },
  );

  test.each(['open', 'sqlite_master', 'FROM vault'])(
    'à la lecture, sur « %s » : une panne, pas une absence',
    (step) => {
      const base = createVaultBase(phone.file);
      base.write(makeRow());
      phone.failing.sql = step;
      expect(() => base.read()).toThrow(fault('BASE_UNREAD'));
    },
  );

  test('une fermeture qui échoue ne change pas la réponse', () => {
    const base = createVaultBase(phone.file);
    const row = makeRow();
    phone.failing.sql = 'close';
    base.write(row);
    expect(base.read()).toEqual(row);
  });

  test('une table sans ligne se lit comme rien', () => {
    const base = createVaultBase(phone.file);
    base.write(makeRow());
    const database = new DatabaseSync(phone.path);
    database.exec('DELETE FROM vault');
    database.close();
    expect(base.read()).toBeNull();
  });

  test('un fichier qui n’est plus une base : abîmé, et laissé là', () => {
    mkdirSync(phone.directory);
    writeFileSync(phone.path, Buffer.alloc(8_192, 7));
    const base = createVaultBase(phone.file);
    expect(() => base.read()).toThrow(fault('BASE_BROKEN'));
    expect(() => base.hasRow()).toThrow(fault('BASE_BROKEN'));
    expect(() => base.write(makeRow())).toThrow(fault('BASE_BROKEN'));
    expect(phone.bytes()).toEqual(Buffer.alloc(8_192, 7));
  });

  test('l’erreur d’origine ne sort pas', () => {
    const base = createVaultBase(phone.file);
    phone.failing.sql = 'open';
    let caught: unknown;
    try {
      base.write(makeRow());
    } catch (error) {
      caught = error;
    }
    expect((caught as Error).stack).not.toContain(LEAK);
    expect((caught as Error).cause).toBeUndefined();
    expect(existsSync(phone.path)).toBe(false);
  });
});
