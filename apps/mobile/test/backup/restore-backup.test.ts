// Restauration : tout ou rien, dans une vraie transaction SQLite, celle de Node.
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { restoreBackup } from '../../src/backup/restore-backup.ts';
import { createSetAll, type RunInTransaction } from '../../src/preferences/set-all.ts';
import type { PreferencesStore } from '../../src/preferences/store.ts';
import { loadSettings } from '../../src/preferences/stored-settings.ts';
import { loadReminders } from '../../src/reminders/stored-reminders.ts';
import { CONTENT, readTestNovenas } from './backup-content.ts';

const BEFORE = {
  'novenas.v1': '[{"id":"old","firstDay":"2026-01-01"}]',
  'reading-position.v1': '{"date":"2026-12-25"}',
  'reminders.v1': '{"reminders":[],"quietHours":null,"wording":"discreet"}',
  'settings.v1': '{"theme":"dark"}',
};

let database: DatabaseSync;
let store: PreferencesStore;
/** Écritures réussies avant une panne ; sans limite d'ordinaire. */
let writesBeforeFailure: number;

beforeEach(() => {
  database = new DatabaseSync(':memory:');
  database.exec('CREATE TABLE storage (key TEXT PRIMARY KEY NOT NULL, value TEXT)');
  const [get, set] = [
    database.prepare('SELECT value FROM storage WHERE key = ?'),
    database.prepare('INSERT OR REPLACE INTO storage (key, value) VALUES (?, ?)'),
  ];
  writesBeforeFailure = Number.POSITIVE_INFINITY;
  store = {
    get: (key) => (get.get(key) as { value: string } | undefined)?.value ?? null,
    set(key, value) {
      if (writesBeforeFailure === 0) throw new Error('database or disk is full');
      writesBeforeFailure -= 1;
      set.run(key, value);
    },
    remove: (key) => void database.prepare('DELETE FROM storage WHERE key = ?').run(key),
    clear: () => database.exec('DELETE FROM storage'),
  };
  for (const [key, value] of Object.entries(BEFORE)) store.set(key, value);
});
afterEach(() => database.close());

/** Comme `withTransactionSync` d'`expo-sqlite`. */
const runInTransaction: RunInTransaction = (task) => {
  database.exec('BEGIN');
  try {
    task();
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
};

const readAll = () =>
  Object.fromEntries(
    (database.prepare('SELECT key, value FROM storage').all() as { key: string; value: string }[]).map(
      ({ key, value }) => [key, value],
    ),
  );

describe('restoreBackup', () => {
  test('remplace les trois parties, relues par les vrais lecteurs, sans toucher à la place de lecture', () => {
    restoreBackup(CONTENT, createSetAll(runInTransaction, store.set));
    expect(loadSettings(store)).toEqual(CONTENT.settings);
    expect(loadReminders(store)).toEqual({ settings: CONTENT.reminders, leftAside: 0 });
    expect(readTestNovenas(JSON.parse(store.get('novenas.v1') ?? 'null')).kept).toEqual(CONTENT.novenas);
    expect(Object.keys(readAll()).sort()).toEqual(Object.keys(BEFORE));
    expect(store.get('reading-position.v1')).toBe(BEFORE['reading-position.v1']);
  });

  test.each([0, 1, 2])('une panne après %i écriture(s) ne change rien, et se dit', (count) => {
    writesBeforeFailure = count;
    expect(() => restoreBackup(CONTENT, createSetAll(runInTransaction, store.set))).toThrow('disk is full');
    expect(readAll()).toEqual(BEFORE);
  });

  test('sans transaction possible, rien n’est écrit', () => {
    expect(() => restoreBackup(CONTENT, createSetAll(null, store.set))).toThrow('aucune transaction');
    expect(readAll()).toEqual(BEFORE);
  });
});
