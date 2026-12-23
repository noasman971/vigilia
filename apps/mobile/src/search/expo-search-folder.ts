/** Dossier de l'index sur le téléphone, par `expo-file-system` et `expo-sqlite`. */
import { Directory, File, Paths } from 'expo-file-system';
import { openDatabaseAsync } from 'expo-sqlite';
import type { SqlRow } from '@vigilia/content-reader';
import type { SearchFolder } from './types';

/**
 * Dossier dans le cache : l'index se refait seul. Le téléphone peut donc l'effacer pour gagner de la place,
 * et iOS ne le sauvegarde pas.
 */
export function createExpoSearchFolder(): SearchFolder {
  const directory = new Directory(Paths.cache, 'recherche');
  const at = (name: string) => new File(directory, name);
  return {
    list: () => (directory.exists ? directory.list().map((entry) => entry.name) : []),
    remove: (name) => {
      if (at(name).exists) at(name).delete();
    },
    rename: (from, to) => at(from).rename(to),
    async open(name) {
      directory.create({ intermediates: true, idempotent: true });
      const database = await openDatabaseAsync(name, { useNewConnection: true }, directory.uri);
      return {
        execute: (sql) => database.execAsync(sql),
        all: (sql, parameters = []) => database.getAllAsync<SqlRow>(sql, [...parameters]),
        close: () => database.closeAsync(),
      };
    },
  };
}
