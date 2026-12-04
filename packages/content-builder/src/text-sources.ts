/**
 * Lecture des fiches de sources (content/sources/<id>.json).
 * Elles remplacent l'ancienne liste en dur de socle-liturgique/src/sources.ts.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASSET_MANIFEST_FILE_NAME, validateTextSource, type TextSource } from '@vigilia/content-schema';
import { describeError } from './errors.ts';

/** Préfixe des messages : les fiches vivent toujours dans content/sources. */
const SOURCES_LABEL = 'content/sources';

/** Fiches valides, et problèmes trouvés dans les autres. */
export type TextSourceFilesReading = { sources: TextSource[]; problems: string[] };

function readOneSourceFile(directory: string, fileName: string): { source?: TextSource; problems: string[] } {
  const label = `${SOURCES_LABEL}/${fileName}`;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(join(directory, fileName), 'utf8'));
  } catch (error) {
    return {
      problems: [`${label} : JSON illisible (${describeError(error)}).`],
    };
  }
  const result = validateTextSource(parsed);
  if (!result.success) return { problems: result.problems.map((problem) => `${label} : ${problem}`) };
  const expectedId = fileName.replace(/\.json$/, '');
  if (result.data.id !== expectedId) {
    return {
      problems: [`${label} : id « ${result.data.id} » différent du nom du fichier (« ${expectedId} »).`],
    };
  }
  return { source: result.data, problems: [] };
}

/**
 * Lit et valide toutes les fiches du dossier, sauf le manifeste des actifs.
 * @param sourcesDirectory Dossier content/sources.
 * @returns Les fiches valides, triées par nom de fichier, et un problème par défaut trouvé.
 */
export function readTextSourceFiles(sourcesDirectory: string): TextSourceFilesReading {
  if (!existsSync(sourcesDirectory)) {
    return { sources: [], problems: [`${SOURCES_LABEL} : dossier des fiches introuvable.`] };
  }
  const fileNames = readdirSync(sourcesDirectory)
    .filter((fileName) => fileName.endsWith('.json') && fileName !== ASSET_MANIFEST_FILE_NAME)
    .sort();
  if (fileNames.length === 0)
    return { sources: [], problems: [`${SOURCES_LABEL} : aucune fiche de source.`] };
  const reading: TextSourceFilesReading = { sources: [], problems: [] };
  for (const fileName of fileNames) {
    const { source, problems } = readOneSourceFile(sourcesDirectory, fileName);
    if (source) reading.sources.push(source);
    reading.problems.push(...problems);
  }
  return reading;
}

/**
 * Lit les fiches pour construire une base : refuse de continuer si une seule est fautive.
 * @param sourcesDirectory Dossier content/sources.
 * @throws Error qui liste les problèmes.
 */
export function loadTextSources(sourcesDirectory: string): TextSource[] {
  const { sources, problems } = readTextSourceFiles(sourcesDirectory);
  if (problems.length > 0) {
    throw new Error(`Fiches de sources invalides :\n- ${problems.join('\n- ')}`);
  }
  return sources;
}
