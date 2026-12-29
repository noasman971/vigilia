/**
 * Textes de la bibliothèque, tels qu'ils sont rangés : un dossier par source, un fichier JSON par livre ou par sujet.
 *
 * - `bible` : le nom d'une Bible et ce que l'app en dit.
 * - `verses` : un livre d'une Bible, { chapitre : { verset : texte } }. « ¶ » à la fin : un alinéa finit là.
 * - `documents` : des documents entiers, par nom (`commentary/fillion/gn/1`).
 * - `parts` : une part d'un document que plusieurs sources font ensemble.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import * as z from 'zod';
import { describeError } from '../errors.ts';
import { VERSIONED_LIBRARY_DIRECTORY, type ContentPaths } from '../paths.ts';
import type { LibrarySource } from './library-sources.ts';

const numberKey = z.string().regex(/^\d+$/);
const jsonRecord = z.record(z.string(), z.unknown());

const libraryFileSchema = z
  .strictObject({
    bible: z
      .strictObject({
        id: z.string().min(1),
        position: z.number().int().positive(),
        name: z.string().min(1),
        detail: z.string().min(1),
        language: z.enum(['la', 'fr']),
        psalmNumbering: z.enum(['vulgate', 'hebrew']),
        credit: z.string(),
      })
      .optional(),
    verses: z
      .strictObject({
        bible: z.string(),
        book: z.string(),
        chapters: z.record(numberKey, z.record(numberKey, z.string().min(1))),
      })
      .optional(),
    documents: jsonRecord.optional(),
    parts: z.record(z.string(), jsonRecord).optional(),
  })
  .refine((file) => Object.keys(file).length > 0, { error: 'fichier vide' });

/** Un fichier de textes, lu et contrôlé. */
export type LibraryFile = z.infer<typeof libraryFileSchema>;
export type FileBible = NonNullable<LibraryFile['bible']>;
export type FileVerses = NonNullable<LibraryFile['verses']>;

const bookListSchema = z.array(
  z.strictObject({
    id: z.string(),
    name: z.string(),
    latinName: z.string(),
    section: z.string(),
    chapterCount: z.number().int().positive(),
  }),
);

/** Livre de la Bible, tel que l'app le nomme. */
export type BibleBook = z.infer<typeof bookListSchema>[number];

/** Les 73 livres, dans l'ordre de la Vulgate. */
export function readBibleBooks(): BibleBook[] {
  return bookListSchema.parse(
    JSON.parse(readFileSync(new URL('./bible-books.json', import.meta.url), 'utf8')),
  );
}

const listFolders = (directory: string): string[] =>
  existsSync(directory)
    ? readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => name)
    : [];

/**
 * Refuse un dossier qui n'est pas au catalogue, ou un dossier du dépôt qui n'y est pas admis : rien n'entre dans l'app ni
 * dans le dépôt sans qu'on l'ait dit.
 */
export function assertKnownFolders(
  { versionedLibraryTexts, privateLibraryTexts }: ContentPaths,
  catalogue: readonly LibrarySource[],
): void {
  for (const name of listFolders(privateLibraryTexts)) {
    if (catalogue.some(({ id }) => id === name)) continue;
    throw new Error(
      `Dossier inconnu : ${join(privateLibraryTexts, name)}. L'ajouter à library-sources.ts, avec sa fiche.`,
    );
  }
  for (const name of listFolders(versionedLibraryTexts)) {
    if (catalogue.some(({ id, isVersioned }) => id === name && isVersioned)) continue;
    throw new Error(
      `Dossier non admis dans le dépôt : ${VERSIONED_LIBRARY_DIRECTORY}${name}. Le ranger dans content/private/bibliotheque ; seul le propriétaire admet une source (isVersioned, library-sources.ts).`,
    );
  }
}

const holdsFiles = (directory: string): boolean => existsSync(directory) && readdirSync(directory).length > 0;

/**
 * Dossier des textes d'une source : celui du dépôt, ou celui de ce poste. Il peut ne pas exister.
 * @throws Les deux : on ne saurait lequel croire.
 */
export function findSourceFolder(
  { versionedLibraryTexts, privateLibraryTexts }: ContentPaths,
  id: string,
): string {
  const versioned = join(versionedLibraryTexts, id);
  const own = join(privateLibraryTexts, id);
  if (!holdsFiles(versioned)) return own;
  if (!holdsFiles(own)) return versioned;
  throw new Error(
    `« ${id} » a ses textes à deux endroits : ${VERSIONED_LIBRARY_DIRECTORY}${id} et content/private/bibliotheque/${id}. N'en garder qu'un : celui du dépôt fait foi, sortir l'autre de content/private/bibliotheque.`,
  );
}

/**
 * Lit les fichiers d'une source, dans l'ordre de leurs noms.
 * @returns `null` si son dossier n'est pas sur ce poste.
 * @throws Fichier illisible ou d'une autre forme ; le message dit lequel, sans citer son texte.
 */
export function readLibraryFiles(directory: string): LibraryFile[] | null {
  if (!existsSync(directory)) return null;
  const names = readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.json'))
    .sort();
  if (names.length === 0) return null;
  return names.map((name) => {
    const path = join(directory, name);
    const label = `${basename(directory)}/${relative(directory, path).replace(/\\/g, '/')}`;
    let content: unknown;
    try {
      content = JSON.parse(readFileSync(path, 'utf8'));
    } catch (error) {
      const reason = error instanceof SyntaxError ? 'JSON abîmé' : describeError(error);
      throw new Error(`${label} : ${reason}.`, { cause: error });
    }
    const result = libraryFileSchema.safeParse(content);
    if (result.success) return result.data;
    const places = result.error.issues.map(
      ({ path: place }) => place.map(String).join('.') || 'fichier entier',
    );
    throw new Error(`${label} : forme inattendue (${[...new Set(places)].join(', ')}).`);
  });
}
