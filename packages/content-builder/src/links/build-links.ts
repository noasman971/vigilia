/**
 * Tables de renvois de la base des livres (`link-documents.ts`) : la Bible, la messe, les livres et la Chaîne d'or, reliés par les
 * seules références que le missel ou les livres écrivent. Des adresses, aucune phrase. Ne connaît que les livres de cette base : un
 * livre au statut `a_clarifier` n'a donc aucun renvoi dans l'app publique. Pur.
 */
import type {
  BibleLinksDocument,
  BookChapterDocument,
  BookDocument,
  BookLinksDocument,
  CatenaLinksDocument,
  CitingPassage,
  CommentedPassage,
  MassLinksDocument,
  WrittenReference,
} from '@vigilia/content-schema';
import { readReferences } from '@vigilia/text-markup';
import type { BibleIndex } from './bible-index.ts';
import { checkReference } from './check-reference.ts';
import { COMMENTED_BOOKS, listCommentedChapters, readCommentedPassage } from './commented-passage.ts';
import type { MassReadings } from './mass-readings.ts';
import { createChapterCheck } from './named-chapter.ts';
import { readNamedWork } from './named-work.ts';

export type LinkSources = {
  /** Documents de la base des livres : `book/<id>`, `book/<id>/<chapitre>`. */
  readonly books: ReadonlyMap<string, unknown>;
  /** Documents de la bibliothèque ; seule la Chaîne d'or, `commentary/peres/…`, y sert. */
  readonly library: ReadonlyMap<string, unknown>;
  readonly bible: BibleIndex;
  /** Vide sans la base de contenu. */
  readonly mass: MassReadings;
};

/** Références d'un livre : trouvées, reliées, laissées et pourquoi. */
export type ReferenceCounts = {
  readonly book: string;
  readonly linked: number;
  /** Nom qui peut dire deux livres, ou « Ibid. ». */
  readonly unsure: number;
  /** Chapitre ou verset qui n'existe pas. */
  readonly absent: number;
  /** La phrase citée n'est pas à ce numéro : il est mal imprimé. */
  readonly contradicted: number;
  /** Homélies dont le titre donne le passage commenté. */
  readonly comments: number;
};

export type BuiltLinks = {
  readonly documents: readonly (readonly [name: string, content: object])[];
  readonly counts: readonly ReferenceCounts[];
  /** Extraits de la Chaîne d'or reliés à une œuvre. */
  readonly catena: number;
};

type LinkedChapter = { readonly book: string; readonly chapter: string; readonly links: BookLinksDocument };
type Tally = { linked: number; unsure: number; absent: number; contradicted: number; comments: number };

/** Une homélie cite son évangile dans ses premiers alinéas. */
const OPENING_LINES = 4;

/** Texte d'un alinéa tel que l'app le montre : les places s'y comptent (`readLineText`, apps/mobile). */
function readShownText(line: BookChapterDocument['lines'][number]): string | null {
  const text = typeof line === 'string' ? line : 'centered' in line ? line.centered : null;
  return text === null ? null : text.replace(/[⟦⟧]/gu, '');
}

function readChapterReferences(
  lines: BookChapterDocument['lines'],
  bible: BibleIndex,
  tally: Tally,
): readonly WrittenReference[] {
  return lines.flatMap((line, rank) => {
    const text = readShownText(line);
    if (text === null) return [];
    const { read, unread } = readReferences(text);
    tally.unsure += unread.length;
    return read.flatMap((reference): WrittenReference[] => {
      const verdict = checkReference(text, reference, bible);
      tally[verdict === 'sure' ? 'linked' : verdict] += 1;
      const { start, end, book, chapter, verse, lastVerse } = reference;
      return verdict === 'sure' ? [[rank, start, end, book, chapter, verse, lastVerse]] : [];
    });
  });
}

function linkBook(id: string, { books, bible }: LinkSources) {
  const document = books.get(`book/${id}`) as BookDocument;
  const tally: Tally = { linked: 0, unsure: 0, absent: 0, contradicted: 0, comments: 0 };
  const commented = COMMENTED_BOOKS[id];
  const chapters = document.parts.flatMap((part) =>
    part.chapters.flatMap(({ id: chapter, title }): LinkedChapter[] => {
      const stored = books.get(`book/${id}/${chapter}`) as BookChapterDocument | undefined;
      const lines = stored?.lines ?? [];
      const references = readChapterReferences(lines, bible, tally);
      const opening = lines.slice(0, OPENING_LINES).map(readShownText).join('\n');
      const comments =
        commented === undefined ? null : readCommentedPassage({ book: commented, title, opening }, bible);
      if (comments !== null) tally.comments += 1;
      if (references.length === 0 && comments === null) return [];
      return [{ book: id, chapter, links: { references, ...(comments !== null && { comments }) } }];
    }),
  );
  return { chapters, counts: { book: id, ...tally } };
}

/** Une table par chapitre de la Bible, dans l'ordre des livres. */
function linkBible(chapters: readonly LinkedChapter[]): ReadonlyMap<string, BibleLinksDocument> {
  const tables = new Map<string, { comments: [string, string][]; citations: CitingPassage[] }>();
  const open = (key: string) => {
    const table = tables.get(key) ?? { comments: [], citations: [] };
    tables.set(key, table);
    return table;
  };
  for (const { book, chapter, links } of chapters) {
    const { comments, references } = links;
    for (const number of comments === undefined ? [] : listCommentedChapters(comments)) {
      open(`${comments?.book ?? ''}/${number}`).comments.push([book, chapter]);
    }
    for (const [line, start, , cited, number, verse, last] of references) {
      open(`${cited}/${number}`).citations.push([book, chapter, line, start, verse, last]);
    }
  }
  return tables;
}

const covers = ({ from, to }: CommentedPassage, chapter: number, verse: number): boolean => {
  const isAfterStart = chapter > from[0] || (chapter === from[0] && verse >= from[1]);
  if (to === null) return isAfterStart && chapter === from[0] && verse === from[1];
  return isAfterStart && (chapter < to[0] || (chapter === to[0] && (to[1] === null || verse <= to[1])));
};

type Extract = {
  readonly author: string;
  readonly work: string;
  readonly text: string;
  readonly chapter: number;
  readonly verse: number;
};

type CatenaSources = {
  readonly books: LinkSources['books'];
  /** Passage de chaque homélie, « homelies-sur-matthieu/1.7 ». */
  readonly commented: ReadonlyMap<string, CommentedPassage>;
  /** Vrai si l'extrait peut venir de ce chapitre. */
  readonly isFrom: (excerpt: string, book: string, chapter: string) => boolean;
};

/** Chaque livre n'est lu qu'une fois, et seulement s'il est nommé. */
function createExtractCheck(books: LinkSources['books']): CatenaSources['isFrom'] {
  const checks = new Map<string, ReturnType<typeof createChapterCheck>>();
  return (excerpt, book, chapter) => {
    const start = `book/${book}/`;
    const check =
      checks.get(book) ??
      createChapterCheck(
        new Map(
          [...books].flatMap(([name, content]) =>
            name.startsWith(start)
              ? [
                  [
                    name.slice(start.length),
                    (content as BookChapterDocument).lines.map(readShownText).join(' '),
                  ] as const,
                ]
              : [],
          ),
        ),
      );
    checks.set(book, check);
    return check(excerpt, chapter);
  };
}

/** L'œuvre nommée sous un extrait, à son chapitre s'il y est vraiment ; sinon le livre seul. */
function linkExtract(extract: Extract, { books, commented, isFrom }: CatenaSources): string | null {
  const named = readNamedWork(extract.author, extract.work);
  if (named === null || !books.has(`book/${named.book}`)) return null;
  const { book, chapter } = named;
  if (chapter === null || !books.has(`book/${book}/${chapter}`)) return book;
  const passage = commented.get(`${book}/${chapter}`);
  // Les éditions ne comptent pas toutes ces homélies de même : le titre de celle-ci doit dire ce verset.
  const isRight =
    COMMENTED_BOOKS[book] === undefined
      ? isFrom(extract.text, book, chapter)
      : passage !== undefined && covers(passage, extract.chapter, extract.verse);
  return isRight ? `${book}/${chapter}` : book;
}

function linkCatena(
  { books, library }: LinkSources,
  chapters: readonly LinkedChapter[],
): ReadonlyMap<string, CatenaLinksDocument> {
  const commented = new Map(
    chapters.flatMap(({ book, chapter, links: { comments } }) =>
      comments === undefined ? [] : [[`${book}/${chapter}`, comments] as const],
    ),
  );
  const isFrom = createExtractCheck(books);
  const tables = new Map<string, CatenaLinksDocument>();
  for (const [name, content] of library) {
    const [, gospel, chapter] = /^commentary\/peres\/([^/]+)\/(\d+)$/u.exec(name) ?? [];
    if (gospel === undefined) continue;
    const sources = { books, isFrom, commented: gospel === 'mt' ? commented : new Map() };
    const links = Object.entries(content as Readonly<Record<string, unknown>>).flatMap(([verse, notes]) =>
      (Array.isArray(notes) ? (notes as readonly (readonly string[])[]) : []).flatMap((note, rank) => {
        const [author = '', work = '', text = ''] = note;
        const place = { chapter: Number(chapter), verse: Number(verse) };
        const link = linkExtract({ author, work, text, ...place }, sources);
        return link === null ? [] : [[`${verse}/${rank}`, link] as const];
      }),
    );
    if (links.length > 0) tables.set(`${gospel}/${chapter}`, Object.fromEntries(links));
  }
  return tables;
}

/** Quelques références du missel, mal copiées, disent un verset qui n'existe pas (Dn 31, 29) : elles n'entrent pas. */
const linkMass = ({ mass, bible }: LinkSources) =>
  [...mass].flatMap(([key, found]) => {
    const [book = '', chapter = ''] = key.split(' ');
    const readings = found.filter(([, , verse]) => bible.has(book, Number(chapter), verse));
    const content: MassLinksDocument = { readings };
    return readings.length === 0 ? [] : [[`links/mass/${book}/${chapter}`, content] as const];
  });

const isBook = (name: string): boolean => /^book\/[^/]+$/u.test(name);

export function buildLinks(sources: LinkSources): BuiltLinks {
  const ids = [...sources.books.keys()].filter(isBook).map((name) => name.slice('book/'.length));
  const linked = ids.map((id) => linkBook(id, sources));
  const chapters = linked.flatMap((book) => book.chapters);
  const catena = linkCatena(sources, chapters);
  return {
    documents: [
      ...chapters.map(({ book, chapter, links }) => [`links/book/${book}/${chapter}`, links] as const),
      ...[...linkBible(chapters)].map(([key, table]) => [`links/bible/${key}`, table] as const),
      ...linkMass(sources),
      ...[...catena].map(([key, table]) => [`links/catena/${key}`, table] as const),
    ],
    counts: linked.map(({ counts }) => counts),
    catena: [...catena.values()].reduce((sum, table) => sum + Object.keys(table).length, 0),
  };
}

/** Compte rendu d'un livre ; `null` s'il n'a aucune référence. */
export function describeReferences(counts: ReferenceCounts): string | null {
  const { book, linked, unsure, absent, contradicted, comments } = counts;
  const found = linked + unsure + absent + contradicted;
  if (found + comments === 0) return null;
  const left = `${unsure} sans livre sûr, ${absent} hors de la Bible, ${contradicted} mal numérotées`;
  const titles = comments === 0 ? '' : ` ; ${comments} homélies reliées par leur titre`;
  return `${book} : ${found} références, ${linked} reliées, ${left}${titles}.`;
}
