/** Écrit un livre dans content/private/bibliotheque/<source>/, que Git ignore, et ses nombres dans sa fiche. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { replaceEdition, writeDate } from '../churches/sheet-edition.ts';
import { CACHE_DIRECTORY, describeRepositoryPath, type ContentPaths } from '../paths.ts';
import type { BookRecipe, BuiltBook } from './build-book.ts';

function writeDocuments(directory: string, id: string, { documents, parts }: BuiltBook): string {
  mkdirSync(directory, { recursive: true });
  const path = join(directory, `${id}.json`);
  writeFileSync(path, JSON.stringify({ documents, parts }));
  return path;
}

/**
 * @returns Le chemin du fichier écrit.
 * @throws Le texte n'est plus celui qui fut contrôlé : il attend dans .cache/livres/, et rien d'autre ne change.
 */
export function saveBook(paths: ContentPaths, recipe: BookRecipe, book: BuiltBook, date: string): string {
  const { source, id, about, digest } = recipe;
  if (book.digest !== digest) {
    const waiting = writeDocuments(join(paths.repositoryRoot, CACHE_DIRECTORY, 'livres'), id, book);
    throw new Error(
      `${about.title} : ce n’est plus le texte contrôlé. Le nouveau est dans ` +
        `${describeRepositoryPath(waiting, paths.repositoryRoot)} : le comparer à l’ancien, puis écrire son empreinte ` +
        `dans packages/content-builder/src/books/${id}.ts : ${book.digest}`,
    );
  }
  const path = writeDocuments(join(paths.privateLibraryTexts, source), id, book);
  const sheet = join(paths.sourcesDirectory, `${source}.json`);
  const chapters = Object.keys(book.documents).length - 1;
  const edition = `${about.edition} ; ${chapters} chapitres, relevé du ${writeDate(Date.parse(date))}, texte sha256:${digest}.`;
  writeFileSync(sheet, replaceEdition(readFileSync(sheet, 'utf8'), edition));
  return path;
}
