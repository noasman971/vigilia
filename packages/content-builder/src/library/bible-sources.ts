/** Lecture des Bibles de content/private/bibles, et versets prêts pour la base. Aucun mot n'est changé. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as z from 'zod';
import { separateGluedWords } from './glued-words.ts';
import type { BibleSourceKey, CatalogueBible } from './library-catalogue.ts';

const BOOK_LIST_FILE = 'livres.json';

/** Signe d'alinéa de la Vulgate. */
export const PARAGRAPH_MARK = '¶';

const PSALMS = 'ps';

const chapterCount = z.number().int().positive();
const bookListSchema = z.array(
  z.tuple([
    z.string(),
    z.string(),
    z.string(),
    z.tuple([chapterCount, chapterCount, chapterCount]),
    z.string(),
  ]),
);
/** { chapitre: { verset: texte } } */
const chaptersSchema = z.record(z.string().regex(/^\d+$/), z.record(z.string().regex(/^\d+$/), z.string()));
const bookFileSchema = z.record(
  z.string(),
  z.object({ v: chaptersSchema, f: chaptersSchema, r: chaptersSchema, c: chaptersSchema }),
);

/** Texte d'un livre dans une Bible : { chapitre: { verset: texte } }. */
export type SourceChapters = z.infer<typeof chaptersSchema>;

/** Livre et ses quatre textes, tels que dans les fichiers. */
export type SourceBook = {
  readonly id: string;
  readonly name: string;
  readonly latinName: string;
  /** Nombre de chapitres annoncé par livres.json, par Bible. */
  readonly chapterCounts: Readonly<Record<BibleSourceKey, number>>;
  readonly texts: Readonly<Record<BibleSourceKey, SourceChapters>>;
};

/** Verset tel que dans la table `verses`. */
export type LibraryVerse = {
  readonly chapter: number;
  readonly verse: number;
  readonly text: string;
  readonly endsParagraph: boolean;
};

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

/**
 * Lit les livres et leurs textes, dans l'ordre de livres.json.
 * @param directory Dossier content/private/bibles.
 * @returns `null` si les Bibles ne sont pas sur ce poste.
 * @throws Fichier d'une autre forme, ou livre annoncé mais absent.
 */
export function readSourceBooks(directory: string): SourceBook[] | null {
  const listPath = join(directory, BOOK_LIST_FILE);
  if (!existsSync(listPath)) return null;
  const files = new Map<string, z.infer<typeof bookFileSchema>>();
  const readFile = (name: string) => {
    const file = files.get(name) ?? bookFileSchema.parse(readJson(join(directory, `${name}.json`)));
    files.set(name, file);
    return file;
  };
  return bookListSchema
    .parse(readJson(listPath))
    .map(([id, name, latinName, [vulgate, fillion, crampon], fileName]) => {
      const texts = readFile(fileName)[id];
      if (texts === undefined) throw new Error(`Livre « ${id} » absent de ${fileName}.json.`);
      // Tours a les mêmes chapitres que Fillion (page du propriétaire, « rang »).
      return {
        id,
        name,
        latinName,
        chapterCounts: { v: vulgate, f: fillion, r: fillion, c: crampon },
        texts,
      };
    });
}

/** Ôte le signe d'alinéa et les espaces qui l'entourent ; au milieu d'un verset, une espace reste entre les mots. */
export function removeParagraphMark(source: string): string {
  return source.replace(/\s*¶\s*/g, ' ').trim();
}

/** Versets d'un chapitre après lesquels la Vulgate finit un alinéa. */
function listParagraphEnds(vulgate: SourceChapters[string]): ReadonlySet<string> {
  return new Set(Object.keys(vulgate).filter((verse) => vulgate[verse]?.includes(PARAGRAPH_MARK)));
}

const hasSameVerses = (first: SourceChapters[string], second: SourceChapters[string]) =>
  Object.keys(first).join() === Object.keys(second).join();

/**
 * Versets d'un livre dans une Bible. Les alinéas sont ceux de l'édition latine, quand le chapitre a les mêmes
 * versets qu'elle : un numéro décalé couperait le texte au mauvais endroit.
 */
export function listVerses(book: SourceBook, bible: CatalogueBible): LibraryVerse[] {
  const followsVulgate = book.id !== PSALMS || bible.psalmNumbering === 'vulgate';
  return Object.entries(book.texts[bible.sourceKey]).flatMap(([chapter, verses]) => {
    const vulgate = book.texts.v[chapter];
    const isAligned = followsVulgate && vulgate !== undefined && hasSameVerses(vulgate, verses);
    const paragraphEnds = isAligned ? listParagraphEnds(vulgate) : new Set<string>();
    return Object.entries(verses).map(([verse, source]) => ({
      chapter: Number(chapter),
      verse: Number(verse),
      text: separateGluedWords(
        removeParagraphMark(source),
        bible.sourceKey,
        `${book.id} ${chapter},${verse}`,
      ),
      endsParagraph: paragraphEnds.has(verse),
    }));
  });
}
