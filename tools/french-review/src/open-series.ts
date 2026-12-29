/** Trouve une série, sa fiche de droits et son latin, puis ouvre le bureau de relecture. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateTextSource, type TextLookup, type TextSource } from '@vigilia/content-schema';
import { createTextLookup } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { openDesk, type Desk } from './desk.ts';
import { findLatin } from './latin.ts';
import { openReviewFiles } from './review-files.ts';
import { parseJson, readSeries } from './series.ts';

/** Nom de la série d'apprentissage. */
const EXAMPLE = 'exemple';
const COMMAND = 'npm run relecture --';
const SERIES_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface ReviewPaths {
  /** `content/private/relecture` : un dossier par série, ignoré par Git. */
  readonly seriesDirectory: string;
  /** `content/sources` : les fiches de droits. */
  readonly sourcesDirectory: string;
  /** Série d'apprentissage et sa fiche, dans le dépôt. */
  readonly exampleDirectory: string;
}

/** Latin ouvert le temps de le lire. */
export interface OpenedLatin {
  readonly lookup: TextLookup;
  close(): void;
}

/** Ouvre le latin de la base publique. @throws Error si elle n'est pas construite. */
export function openPublicLatin(databasePath: string): OpenedLatin {
  if (!existsSync(databasePath))
    throw new Error(
      'La base des textes latins n’est pas encore construite. Lancez d’abord : npm run contenu',
    );
  const { rows, close } = openContentDatabase(databasePath);
  return { lookup: createTextLookup(rows), close };
}

const seriesFileOf = (directory: string): string => join(directory, 'textes.json');

function listSeries({ seriesDirectory }: ReviewPaths): string[] {
  if (!existsSync(seriesDirectory)) return [];
  return readdirSync(seriesDirectory)
    .filter((name) => existsSync(seriesFileOf(join(seriesDirectory, name))))
    .sort();
}

/**
 * Série à ouvrir : celle que la commande nomme, ou la seule qui existe.
 * @throws Error qui donne la commande à taper.
 */
export function chooseSeries(args: readonly string[], paths: ReviewPaths): string {
  const [asked] = args;
  if (asked !== undefined) {
    if (args.length === 1 && SERIES_NAME_PATTERN.test(asked)) return asked;
    throw new Error('Nom de série attendu : un seul mot, en minuscules, chiffres et tirets.');
  }
  const names = listSeries(paths);
  if (names.length === 1 && names[0] !== undefined) return names[0];
  if (names.length === 0)
    throw new Error(`Aucune série à relire. Pour apprendre l'outil : ${COMMAND} ${EXAMPLE}`);
  throw new Error(`Quelle série ?\n${names.map((name) => `  ${COMMAND} ${name}`).join('\n')}`);
}

/** Copie l'exemple dans le dossier privé, s'il n'y est pas : ses relectures n'entrent pas dans Git. */
function prepareExample({ seriesDirectory, exampleDirectory }: ReviewPaths): void {
  const directory = join(seriesDirectory, EXAMPLE);
  if (existsSync(seriesFileOf(directory))) return;
  mkdirSync(directory, { recursive: true });
  copyFileSync(seriesFileOf(exampleDirectory), seriesFileOf(directory));
}

/** Fiche du français. Rien ne se relit sans elle : elle dit d'où vient le texte et s'il peut être publié. */
function readSource(id: string, directory: string): TextSource {
  const label = `content/sources/${id}.json`;
  const path = join(directory, `${id}.json`);
  if (!SERIES_NAME_PATTERN.test(id) || !existsSync(path))
    throw new Error(`Fiche de droits absente : ${label}.`);
  const result = validateTextSource(parseJson(readFileSync(path, 'utf8'), label));
  if (!result.success) throw new Error(`${label} refusée :\n- ${result.problems.join('\n- ')}`);
  return result.data;
}

/** Date du jour sur le poste, AAAA-MM-JJ. */
export function readToday(now: Date = new Date()): string {
  const twoDigits = (value: number): string => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}

/**
 * Ouvre une série. La base se ferme aussitôt le latin lu : elle peut être reconstruite pendant la relecture.
 * @throws Error en français : série, fiche, base ou relectures absentes ou abîmées.
 */
export function openSeries(name: string, paths: ReviewPaths, openLatin: () => OpenedLatin): Desk {
  if (name === EXAMPLE) prepareExample(paths);
  const directory = join(paths.seriesDirectory, name);
  if (!existsSync(seriesFileOf(directory)))
    throw new Error(`Série introuvable : content/private/relecture/${name}/textes.json`);
  const series = readSeries(readFileSync(seriesFileOf(directory), 'utf8'));
  const source = readSource(
    series.sourceId,
    name === EXAMPLE ? paths.exampleDirectory : paths.sourcesDirectory,
  );
  const files = openReviewFiles(directory);
  files.readReviews();
  const { lookup, close } = openLatin();
  try {
    return openDesk({
      series,
      source,
      latinOf: (place) => findLatin(lookup, place),
      files,
      today: () => readToday(),
    });
  } finally {
    close();
  }
}
