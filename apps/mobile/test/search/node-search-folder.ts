// Dossier d'index dans Node, par `node:sqlite` : mêmes promesses que celui du téléphone.
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SearchFolder } from '../../src/search/types.ts';

export function createNodeSearchFolder(directory: string): SearchFolder {
  const at = (name: string) => join(directory, name);
  return {
    list: () => (existsSync(directory) ? readdirSync(directory) : []),
    remove: (name) => rmSync(at(name), { force: true }),
    rename: (from, to) => renameSync(at(from), at(to)),
    async open(name) {
      mkdirSync(directory, { recursive: true });
      const database = new DatabaseSync(at(name));
      return {
        execute: async (sql) => database.exec(sql),
        all: async (sql, parameters = []) =>
          database.prepare(sql).all(...parameters) as Record<string, string | number | null>[],
        close: async () => database.close(),
      };
    },
  };
}

/** Vrai si le SQLite de ce Node a FTS5. Celui de Node 22.14, en CI, ne l'a pas (« no such module: fts5 »). */
export function hasFts5(): boolean {
  const database = new DatabaseSync(':memory:');
  try {
    database.exec('CREATE VIRTUAL TABLE probe USING fts5(text)');
    return true;
  } catch {
    return false;
  } finally {
    database.close();
  }
}
