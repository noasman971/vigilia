// Dossier d'index en mémoire : note l'ordre des gestes, et peut échouer sur une instruction choisie.
import type { SqlRow, SqlRows } from '@vigilia/content-reader';
import type { SearchFolder } from '../../src/search/types.ts';

export type FakeFolder = SearchFolder & {
  readonly files: Set<string>;
  /** Gestes faits, dans l'ordre : « open a », « close a », « rename a b », « remove a ». */
  readonly steps: string[];
  /** Instructions SQL reçues. */
  readonly statements: string[];
  /** Le SQL qui contient ce texte échoue ; `null` : tout passe. */
  failOn: string | null;
  /** Appelé à chaque tranche de textes. */
  onSlice: () => void;
};

/** Identifiants des textes, rendus par la base factice : trois tranches de mille. */
const TEXT_RANGE: SqlRow = { first: 1, last: 2500 };

export function createFakeFolder(names: readonly string[] = []): FakeFolder {
  const files = new Set(names);
  const steps: string[] = [];
  const statements: string[] = [];
  const receive = (sql: string) => {
    statements.push(sql);
    if (folder.failOn !== null && sql.includes(folder.failOn)) throw new Error('Erreur SQLite factice.');
    if (sql.includes('INSERT')) folder.onSlice();
  };
  const folder: FakeFolder = {
    files,
    steps,
    statements,
    failOn: null,
    onSlice: () => undefined,
    list: () => [...files],
    remove(name) {
      steps.push(`remove ${name}`);
      files.delete(name);
    },
    rename(from, to) {
      steps.push(`rename ${from} ${to}`);
      files.delete(from);
      files.add(to);
    },
    async open(name) {
      steps.push(`open ${name}`);
      files.add(name);
      return {
        execute: async (sql) => receive(sql),
        async all(sql) {
          receive(sql);
          return sql.includes('min(id)') ? [TEXT_RANGE] : [];
        },
        async close() {
          steps.push(`close ${name}`);
        },
      };
    },
  };
  return folder;
}

/** Base de contenu factice : seul son chemin compte. */
export const createFakeContent = (path: string): SqlRows => ({
  all: (sql) => (sql === 'PRAGMA database_list' ? [{ seq: 0, name: 'main', file: path }] : []),
});
