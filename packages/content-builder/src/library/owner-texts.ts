/**
 * Textes donnés par le propriétaire (content/private/bibles et content/private/chapelets), mis sous la forme des autres
 * fichiers de la bibliothèque. Pour la bibliothèque d'essai seulement : la publique ne les lit jamais. Aucun mot n'est
 * changé.
 */
import type { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { listVerses, PARAGRAPH_MARK, readSourceBooks, type SourceBook } from './bible-sources.ts';
import { CATALOGUE_BIBLES, ROSARY_SOURCE_ID, type CatalogueBible } from './library-catalogue.ts';
import { checkLibrary, type BibleCounts } from './library-check.ts';
import type { LibraryFile } from './library-files.ts';
import { checkRosary } from './rosary-check.ts';
import { composeRosary } from './rosary-texts.ts';
import { readRosarySources } from './word-documents.ts';

export type OwnerTexts = {
  /** Fichiers par source : la clé est l'identifiant de sa fiche. */
  readonly files: ReadonlyMap<string, readonly LibraryFile[]>;
  /** Relit les Bibles dans la base finie, verset par verset. @throws Au premier verset absent, vide ou changé. */
  readonly check: (database: DatabaseSync) => void;
};

export type OwnerTextsRequest = {
  /** Dossier content/private. */
  readonly directory: string;
  /** Bibles que les autres sources donnent déjà : les siennes n'entrent pas à côté. */
  readonly givenBibles: ReadonlySet<string>;
  /** Reçoit chaque ligne du compte rendu. */
  readonly report: (line: string) => void;
};

type Chapters = Record<string, Record<string, string>>;

/** Livre d'une Bible. L'alinéa redevient le signe « ¶ » à la fin du verset, comme dans les autres fichiers. */
function toLibraryFile(bible: CatalogueBible, book: SourceBook): LibraryFile {
  const chapters: Chapters = {};
  for (const { chapter, verse, text, endsParagraph } of listVerses(book, bible)) {
    (chapters[chapter] ??= {})[verse] = endsParagraph ? `${text} ${PARAGRAPH_MARK}` : text;
  }
  return { verses: { bible: bible.id, book: book.id, chapters } };
}

/** Document « rosary » ; `null` si les documents du chapelet ne sont pas sur ce poste. */
function readRosaryFile({ directory, report }: OwnerTextsRequest): LibraryFile | null {
  const sources = readRosarySources(join(directory, 'chapelets'));
  if (sources === null) {
    report('Documents du chapelet absents de content/private/chapelets.');
    return null;
  }
  const rosary = composeRosary(sources);
  const { simplifiedWords, instructions, differences } = checkRosary(sources, rosary);
  report(`Chapelet : ${simplifiedWords} mots et signes des formes simplifiées retrouvés, dans l'ordre.`);
  const removed = [...instructions].map(([instruction, count]) => `${instruction} (${count})`);
  report(`  consignes ôtées : ${removed.join(' ; ')}.`);
  for (const difference of differences) report(`  différence : ${difference}`);
  return { documents: { rosary } };
}

function describeCounts({ id, books, chapters, verses, glued, ...characters }: BibleCounts): string {
  const { sourceCharacters, storedCharacters, marks, spaces, cuts } = characters;
  const left = glued.length === 0 ? '' : ` Mots collés laissés tels quels : ${glued.join(' ; ')}.`;
  return (
    `${id} : ${books} livres, ${chapters} chapitres, ${verses} versets ; ${sourceCharacters} caractères lus, ` +
    `${storedCharacters} écrits, ${marks} signes d'alinéa et ${spaces} espaces ôtés, ` +
    `${cuts} blancs remis entre deux mots.${left}`
  );
}

/**
 * Lit les textes du propriétaire. Ceux qui ne sont pas sur ce poste manquent, sans rien arrêter.
 * @throws Fichier d'une autre forme, ou document du chapelet où un mot se perd.
 */
export function readOwnerTexts(request: OwnerTextsRequest): OwnerTexts {
  const { directory, givenBibles, report } = request;
  const files = new Map<string, readonly LibraryFile[]>();
  const books = readSourceBooks(join(directory, 'bibles')) ?? [];
  if (books.length === 0) report('Bibles absentes de content/private/bibles.');
  const bibles = books.length === 0 ? [] : CATALOGUE_BIBLES.filter(({ id }) => !givenBibles.has(id));
  for (const bible of bibles) {
    files.set(bible.sourceId, [{ bible }, ...books.map((book) => toLibraryFile(bible, book))]);
  }
  const rosary = readRosaryFile(request);
  if (rosary !== null) files.set(ROSARY_SOURCE_ID, [rosary]);
  return {
    files,
    check: (database) => {
      for (const counts of checkLibrary(database, { bibles, books })) report(describeCounts(counts));
    },
  };
}
