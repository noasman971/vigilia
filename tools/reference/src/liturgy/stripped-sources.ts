/**
 * Sources sans types, pour `node --jitless` : Node 22.14 retire les types avec WebAssembly, que ce mode
 * n'a pas (« WebAssembly is not defined », vérifié). La mesure retire donc les types avant, dans le
 * processus normal, et `stripped-sources-loader.mjs` sert le résultat au processus mesuré. Les deux modes
 * chargent ainsi le même code, celui des sources, sans compilation écrite dans le dépôt.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { REPOSITORY_ROOT } from '@vigilia/content-builder';

/** Variable d'environnement qui donne au chargeur le fichier des sources. */
export const STRIPPED_SOURCES_VARIABLE = 'VIGILIA_STRIPPED_SOURCES';

/** Chargeur à passer à `node --import`. */
export const STRIPPED_SOURCES_LOADER_URL = new URL('./stripped-sources-loader.mjs', import.meta.url).href;

/** Dossiers de code que charge le processus mesuré. */
const MEASURED_SOURCE_DIRECTORIES = [
  join(REPOSITORY_ROOT, 'packages', 'content-schema', 'src'),
  join(REPOSITORY_ROOT, 'packages', 'content-reader', 'src'),
  join(REPOSITORY_ROOT, 'packages', 'liturgy-engine', 'src'),
  fileURLToPath(new URL('.', import.meta.url)),
];

/**
 * Retire les types de chaque fichier `.ts` des dossiers donnés, sous-dossiers compris.
 * @param directories Dossiers de code (chemins absolus).
 * @returns Une source JavaScript par URL de fichier.
 */
export function stripSources(directories: readonly string[]): Record<string, string> {
  const sources: Record<string, string> = {};
  for (const directory of directories) {
    for (const name of readdirSync(directory, { recursive: true, encoding: 'utf8' })) {
      if (!name.endsWith('.ts')) continue;
      const path = join(directory, name);
      sources[pathToFileURL(path).href] = stripTypeScriptTypes(readFileSync(path, 'utf8'));
    }
  }
  return sources;
}

/**
 * Écrit les sources sans types du moteur, du lecteur et de la mesure.
 * @param path Fichier JSON à écrire (temporaire).
 */
export function writeMeasuredSources(path: string): void {
  writeFileSync(path, JSON.stringify(stripSources(MEASURED_SOURCE_DIRECTORIES)));
}
