/**
 * Ouverture de la bibliothèque (Bibles, textes de dévotion) par une API synchrone à la façon d'`expo-sqlite`.
 *
 * Module pur : la connexion arrive ouverte ; dans Node, elle vient de `node:sqlite`.
 */
import { readSchemaVersion, type SqlRow, type SqlRows } from '@vigilia/content-reader';
import type { LIBRARY_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import type { DatabaseIdentity } from '../content/install-content.ts';
import { openReadOnlyRows, type ContentConnection } from '../content/read-only-rows.ts';
import type { Bible, BibleVerse, Book, BookSection, Library, RosaryTexts } from './library-types.ts';
import { asChoice, asInteger, asText } from './read-fields.ts';
import { parseRosaryTexts } from './rosary-texts.ts';

/**
 * Installée à côté de la base de contenu, sous son propre nom. La bibliothèque d'essai fait 101 Mo le 28 décembre 2026,
 * sans le français de la messe ni le fond de carte ; le reste est de la marge.
 */
export const LIBRARY_IDENTITY: DatabaseIdentity = { prefix: 'bibliotheque', requiredBytes: 160_000_000 };
/** Livres à lire : environ 14 Mo une fois les seize œuvres des Pères entrées ; le reste est de la marge. */
export const BOOKS_IDENTITY: DatabaseIdentity = { prefix: 'livres', requiredBytes: 30_000_000 };

/**
 * Version lue par ce code. Recopiée, car l'index de content-schema charge zod, inutile et lourd dans l'app ;
 * le type refuse la compilation dès que les deux nombres diffèrent.
 */
const SCHEMA_VERSION: typeof LIBRARY_DATABASE_SCHEMA_VERSION = 1;

const BIBLES_SQL = `SELECT id, name, detail, language, psalm_numbering, credit FROM bibles ORDER BY position`;
const BOOKS_SQL = `SELECT id, name, latin_name, section, chapter_count FROM books ORDER BY position`;
const CHAPTER_SQL = `SELECT verse, text, ends_paragraph FROM verses
  WHERE bible = ? AND book = ? AND chapter = ? ORDER BY verse`;
const DOCUMENT_SQL = `SELECT content FROM documents WHERE name = ?`;

/** Chapitres gardés en mémoire : la page, ses voisines, et la même page dans les autres Bibles. */
const KEPT_CHAPTERS = 40;

const LANGUAGES: readonly Bible['language'][] = ['la', 'fr'];
const NUMBERINGS: readonly Bible['psalmNumbering'][] = ['vulgate', 'hebrew'];
const SECTIONS: readonly BookSection[] = [
  'law',
  'history',
  'wisdom',
  'prophets',
  'gospels',
  'acts-and-letters',
  'revelation',
];

const toBible = (row: SqlRow): Bible => ({
  id: asText(row.id, 'bibles.id'),
  name: asText(row.name, 'bibles.name'),
  detail: asText(row.detail, 'bibles.detail'),
  language: asChoice(row.language, LANGUAGES, 'bibles.language'),
  psalmNumbering: asChoice(row.psalm_numbering, NUMBERINGS, 'bibles.psalm_numbering'),
  credit: asText(row.credit, 'bibles.credit'),
});

const toBook = (row: SqlRow): Book => ({
  id: asText(row.id, 'books.id'),
  name: asText(row.name, 'books.name'),
  latinName: asText(row.latin_name, 'books.latin_name'),
  section: asChoice(row.section, SECTIONS, 'books.section'),
  chapterCount: asInteger(row.chapter_count, 'books.chapter_count'),
});

const toVerse = (row: SqlRow): BibleVerse => ({
  number: asInteger(row.verse, 'verses.verse'),
  text: asText(row.text, 'verses.text'),
  endsParagraph: asInteger(row.ends_paragraph, 'verses.ends_paragraph') !== 0,
});

/** Lecteur de chapitres ; le plus anciennement lu sort de la mémoire quand elle est pleine. */
function createChapterReader(rows: SqlRows): Library['readChapter'] {
  const kept = new Map<string, readonly BibleVerse[]>();
  return (bible, book, chapter) => {
    const key = `${bible}/${book}/${chapter}`;
    const verses = kept.get(key) ?? rows.all(CHAPTER_SQL, bible, book, chapter).map(toVerse);
    // Une Map garde l'ordre d'entrée : le remettre à la fin en fait le plus récent.
    kept.delete(key);
    kept.set(key, verses);
    const [oldest] = kept.keys();
    if (kept.size > KEPT_CHAPTERS && oldest !== undefined) kept.delete(oldest);
    return verses;
  };
}

/** Lecteur de documents ; le nom seul d'un document abîmé va dans la console. */
function createDocumentReader(rows: SqlRows): Library['readDocument'] {
  const kept = new Map<string, unknown>();
  return (name) => {
    if (kept.has(name)) return kept.get(name);
    let content: unknown = null;
    try {
      const [row] = rows.all(DOCUMENT_SQL, name);
      if (row !== undefined) content = JSON.parse(asText(row.content, 'documents.content'));
    } catch {
      console.warn(`Document illisible : ${name}.`);
    }
    kept.set(name, content);
    const [oldest] = kept.keys();
    if (kept.size > KEPT_CHAPTERS && oldest !== undefined) kept.delete(oldest);
    return content;
  };
}

/** Textes du chapelet ; `null` s'ils manquent, ou s'ils sont abîmés (la console dit alors quel champ). */
function readRosary(rows: SqlRows): RosaryTexts | null {
  try {
    const [row] = rows.all(DOCUMENT_SQL, 'rosary');
    return row === undefined ? null : parseRosaryTexts(asText(row.content, 'documents.content'));
  } catch (error) {
    // Le message seul d'un champ ; celui de `JSON.parse` peut citer le texte.
    console.warn(
      'Textes du chapelet illisibles.',
      error instanceof SyntaxError ? 'JSON abîmé.' : String(error),
    );
    return null;
  }
}

/**
 * Contrôle la bibliothèque, puis lit ses Bibles et ses livres. La connexion est fermée si la base est refusée.
 * @param name Nom de la base, pour les messages.
 * @throws Autre version du schéma, ou base illisible.
 */
export function createOpenLibrary(connection: ContentConnection, name: string): Library {
  const close = () => connection.closeSync();
  try {
    const rows = openReadOnlyRows(connection);
    const version = readSchemaVersion(rows);
    if (version !== SCHEMA_VERSION) {
      throw new Error(`Bibliothèque au schéma ${version}, attendu : ${SCHEMA_VERSION} (${name}).`);
    }
    const bibles = rows.all(BIBLES_SQL).map(toBible);
    const books = rows.all(BOOKS_SQL).map(toBook);
    let rosary: RosaryTexts | null | undefined;
    return {
      bibles,
      books,
      readChapter: createChapterReader(rows),
      readDocument: createDocumentReader(rows),
      // Lu à la première demande : l'ouverture se fait pendant le premier rendu.
      get rosary() {
        if (rosary === undefined) rosary = readRosary(rows);
        return rosary;
      },
      rows,
      close,
    };
  } catch (error) {
    close();
    throw error;
  }
}
